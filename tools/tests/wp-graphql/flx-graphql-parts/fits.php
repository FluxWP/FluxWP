<?php
/**
 * One PHP process of process-test.sh. Without FLXT_PARTS: prints every set of parts that shipped operations need.
 * With it: builds the schema for that set and checks that all its operations fit, so no request falls back to the
 * complete schema, and that everything their variables and answers can touch is registered.
 */

wp_set_current_user( 1 );
$known = flx_gql_persisted();
$sets  = array();
foreach ( $known['needs'] as $id => $needs ) {
	$needs = explode( ' ', $needs );
	sort( $needs );
	$sets[ implode( ' ', $needs ) ][] = $known['queries'][ $id ];
}
$set = (string) getenv( 'FLXT_PARTS' );
if ( '' === $set ) {
	echo implode( "\n", array_keys( $sets ) ), "\n";
	return;
}

// The fixtures of the test site register types without a list (foreign.php is about that): not part of this check.
foreach ( $GLOBALS['wp_filter']['flx_gql_register']->callbacks as $priority => $callbacks ) {
	foreach ( $callbacks as $callback ) {
		if ( str_contains( str_replace( '\\', '/', flx_gql_callable_file( $callback['function'] ) ), '/mu-plugins/' ) ) {
			remove_action( 'flx_gql_register', $callback['function'], $priority );
		}
	}
}

$docs = $sets[ $set ] ?? array();
$bad  = array();
FLXGQL_Parts::expect( $docs );
FLXGQL_Parts::choose( $docs[0] ?? '' );
$schema = WPGraphQL::get_schema();
if ( null === FLXGQL_Parts::current() ) {
	$bad[] = 'the complete schema was built';
}

/** Every input type below a type. */
$seen  = array();
$input = static function ( $type ) use ( &$input, &$seen ): void {
	$type = GraphQL\Type\Definition\Type::getNamedType( $type );
	if ( ! $type instanceof GraphQL\Type\Definition\InputObjectType || isset( $seen[ $type->name() ] ) ) {
		return;
	}
	$seen[ $type->name() ] = true;
	foreach ( $type->getFields() as $field ) {
		$input( $field->getType() );
	}
};
foreach ( $docs as $doc ) {
	$name = preg_match( '/^(?:query|mutation)\s+(\w+)/m', $doc, $m ) ? $m[1] : '?';
	$ast  = GraphQL\Language\Parser::parse( $doc );
	foreach ( GraphQL\Validator\DocumentValidator::validate( $schema, $ast, GraphQL\Validator\DocumentValidator::defaultRules() ) as $error ) {
		$bad[] = $name . ': ' . $error->getMessage();
	}
	try {
		$info = new GraphQL\Utils\TypeInfo( $schema );
		GraphQL\Language\Visitor::visit(
			$ast,
			GraphQL\Language\Visitor::visitWithTypeInfo(
				$info,
				array(
					'enter' => static function ( $node ) use ( $info, $schema, $input ): void {
						if ( $node instanceof GraphQL\Language\AST\VariableDefinitionNode ) {
							$input( GraphQL\Utils\AST::typeFromAST( array( $schema, 'getType' ), $node->type ) );
						}
						if ( ! $node instanceof GraphQL\Language\AST\FieldNode || ! $info->getFieldDef() ) {
							return;
						}
						foreach ( $info->getFieldDef()->args as $arg ) {
							$input( $arg->getType() );
						}
						$type = GraphQL\Type\Definition\Type::getNamedType( $info->getFieldDef()->getType() );
						if ( $type instanceof GraphQL\Type\Definition\ObjectType ) {
							$type->getInterfaces();
						}
						if ( $type instanceof GraphQL\Type\Definition\AbstractType ) {
							$schema->getTypeMap(); // graphql-php reads every registered type for this answer.
							$schema->getPossibleTypes( $type );
						}
					},
				)
			)
		);
	} catch ( Throwable $e ) {
		$bad[] = $name . ': ' . $e->getMessage();
	}
}
if ( ! $docs ) {
	$bad[] = 'no operations';
}
echo $bad ? "  FAIL [$set] " . implode( "\n       ", array_unique( $bad ) ) . "\n" : sprintf( "  ok   [%s] %d operations\n", $set, count( $docs ) );
exit( $bad ? 1 : 0 );
