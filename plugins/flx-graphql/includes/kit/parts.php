<?php
/**
 * Schema parts: a request registers only what its operations need.
 *
 * WPGraphQL fills its type registry anew in every request: all WordPress types and the types of every active package,
 * although a screen usually asks one package for its data. With all FluxWP packages active that was more than half of
 * the time of a GraphQL request, and of a panel page that prints its first data.
 *
 * The code generator writes persisted-needs.json next to each persisted-queries.json: what a shipped operation needs
 * besides its own package (packages/graphql/scripts/needs.ts). When every operation of a request is a shipped one,
 * only these parts are registered:
 *
 *   <package slug>  what the package registers on `flx_gql_register`
 *   wp              WordPress types (posts, users, media, menus …), WPGraphQL's connections and mutations
 *   settings        FlxSettings… (kit/settings-types.php)
 *   cart            FlxCart… (woo/cart-schema.php)
 *   panel           FlxGraphql… of the settings screen (graphql/panel.php)
 *
 * The root types, Node and the small shared types of the kit are always registered.
 *
 * Everything is registered, as before, for any other operation (IDE, introspection, "admins" and "open" query mode),
 * in debug mode, and for packages without a persisted-needs.json. The WordPress types also stay when another plugin
 * hooks into WPGraphQL's registry.
 *
 * Before anything runs, the documents are validated against the registered parts. If they do not fit, the complete
 * schema is built and the request goes on with that: a wrong or old list costs time, never an answer.
 *
 * For package authors: the files that register types (includes/graphql/…) load only in requests that use the package.
 * A hook that changes what another package answers belongs in the plugin's main file.
 *
 * Off: define( 'FLX_GQL_PARTS', false );
 *
 * @package FLX_GraphQL
 * @since 0.10.0
 */

defined( 'ABSPATH' ) || exit;

/**
 * The parts of the schema of this request.
 */
final class FLXGQL_Parts {

	/** The registry has been filled. */
	private static bool $built = false;

	/**
	 * What the registry holds, or will hold; null = everything.
	 *
	 * @var array<string,true>|null
	 */
	private static ?array $parts = null;

	/**
	 * Documents this page runs later.
	 *
	 * @var list<string>
	 */
	private static array $expected = array();

	/**
	 * Registration callbacks that ran. Each runs once: WPGraphQL keeps the registrations on its own hooks and
	 * repeats them when the schema is built again.
	 *
	 * @var array<string,true>
	 */
	private static array $ran = array();

	/**
	 * What WPGraphQL itself hung on graphql_register_types for the current registry.
	 *
	 * @var array<string,array{function:mixed,priority:int,args:int}>
	 */
	private static array $core = array();

	/** The documents of the running request fit the registered parts. */
	private static bool $checked = false;

	/** Hooks. */
	public static function init(): void {
		add_action( 'graphql_execute_batch_queries', array( __CLASS__, 'expect_batch' ), 1 );
		add_action( 'do_graphql_request', array( __CLASS__, 'choose' ), 1 );
		add_action( 'init_graphql_type_registry', array( __CLASS__, 'before_registry' ), 1 );
		add_action( 'graphql_before_execute', array( __CLASS__, 'use_current_registry' ), 1 );
		add_filter( 'pre_graphql_execute_request', array( __CLASS__, 'check' ), 1, 2 );
		add_filter( 'graphql_validation_rules', array( __CLASS__, 'php_rules' ), 100, 2 );
		add_action( 'graphql_server_config', array( __CLASS__, 'http_rules' ), 100 );
	}

	/**
	 * Names documents the page runs after the next one, so the schema is built once for all of them.
	 *
	 * @param array<mixed> $documents Documents.
	 */
	public static function expect( array $documents ): void {
		self::$expected = array_values( array_filter( $documents, 'is_string' ) );
	}

	/**
	 * The operations of a batch are known together.
	 *
	 * @param mixed $operations OperationParams of the batch.
	 */
	public static function expect_batch( $operations ): void {
		self::expect( self::documents( $operations ) );
	}

	/**
	 * Decides, before the schema is built, what this request needs.
	 *
	 * @param mixed $document Document of the operation.
	 */
	public static function choose( $document ): void {
		self::$checked = false;
		if ( self::$built && null === self::$parts ) {
			return;
		}
		$documents = array( flx_gql_str( $document ) );
		if ( ! self::$built ) {
			self::$parts = self::needed( array_merge( $documents, self::$expected ) );
			return;
		}
		$needed = self::needed( $documents );
		if ( null === $needed || array_diff_key( $needed, self::$parts ) ) {
			self::everything();
		}
	}

	/**
	 * Parts the documents need together; null = everything.
	 *
	 * @param list<string> $documents Documents.
	 * @return array<string,true>|null
	 */
	public static function needed( array $documents ): ?array {
		if ( ( defined( 'FLX_GQL_PARTS' ) && ! FLX_GQL_PARTS ) || ! flx_gql_ready() || \WPGraphQL::debug() ) {
			return null;
		}
		$needs = flx_gql_persisted()['needs'];
		$out   = array();
		foreach ( $documents as $document ) {
			$list = $needs[ hash( 'sha256', $document ) ] ?? null;
			if ( null === $list ) {
				return null;
			}
			foreach ( explode( ' ', $list ) as $part ) {
				$out[ $part ] = true;
			}
		}
		return $out;
	}

	/**
	 * What the registry of this request holds; null = everything. For tests and measurements.
	 *
	 * @return list<string>|null
	 */
	public static function current(): ?array {
		return null === self::$parts ? null : array_map( 'strval', array_keys( self::$parts ) );
	}

	/** Lets go of the schema: the next use builds the complete one. */
	private static function everything(): void {
		self::forget( \WPGraphQL::get_type_registry() );
		\WPGraphQL::clear_schema();
		self::$built   = false;
		self::$parts   = null;
		self::$checked = false;
	}

	/**
	 * Takes what belongs to a registry off WPGraphQL's hooks: the filter it adds for each field, and WPGraphQL's own
	 * registrations, whose resolvers look types up in it. Left there, they would put types of the old schema into the
	 * new one. WPGraphQL adds its registrations again.
	 *
	 * @param \WPGraphQL\Registry\TypeRegistry $registry Type registry.
	 */
	private static function forget( \WPGraphQL\Registry\TypeRegistry $registry ): void {
		global $wp_filter;
		foreach ( self::$core as $callback ) {
			if ( is_callable( $callback['function'] ) ) {
				remove_action( 'graphql_register_types', $callback['function'], $callback['priority'] );
			}
		}
		self::$core = array();
		foreach ( is_array( $wp_filter ) ? array_keys( $wp_filter ) : array() as $hook ) {
			$hook = (string) $hook;
			if ( ! str_contains( $hook, 'graphql_' ) ) {
				continue;
			}
			foreach ( self::callbacks( $hook ) as $callback ) {
				$fn    = $callback['function'];
				$owner = $fn instanceof \Closure ? ( new \ReflectionFunction( $fn ) )->getClosureThis() : ( is_array( $fn ) ? ( $fn[0] ?? null ) : null );
				if ( $owner === $registry && is_callable( $fn ) ) {
					remove_filter( $hook, $fn, $callback['priority'] );
				}
			}
		}
	}

	/**
	 * Runs when WPGraphQL starts to fill the registry: leaves the WordPress types out when nothing needs them.
	 *
	 * @param mixed $registry Type registry.
	 */
	public static function before_registry( $registry ): void {
		if ( self::$built ) {
			self::$ran = array(); // Somebody else asked for a new schema (tests): register again.
		}
		self::$built = true;
		if ( null === self::$parts ) {
			return;
		}
		self::$core = self::callbacks( 'graphql_register_types' );
		add_action( 'graphql_register_types', array( __CLASS__, 'remember_core' ), PHP_INT_MIN );
		if ( isset( self::$parts['wp'] ) || ! $registry instanceof \WPGraphQL\Registry\TypeRegistry || ! self::alone( $registry ) ) {
			return;
		}
		remove_action( 'init_graphql_type_registry', array( $registry, 'init_type_registry' ), 5 );
		do_action( 'graphql_register_initial_types', $registry );
		\WPGraphQL\Type\InterfaceType\Node::register_type();
		// Straight into this registry: WPGraphQL's own root types must win when the complete schema is built later.
		foreach ( array( 'RootQuery', 'RootMutation' ) as $root ) {
			$registry->register_object_type( $root, array( 'description' => '', 'fields' => array() ) );
		}
		// WPGraphQL's deprecated fields belong to the WordPress types as well.
		$held = array_filter( self::callbacks( 'graphql_register_types' ), static fn( array $callback ): bool => is_array( $callback['function'] ) && ( $callback['function'][0] ?? null ) instanceof \WPGraphQL\Deprecated );
		self::hold( 'graphql_register_types', $held, static fn() => do_action( 'graphql_register_types', $registry ) );
		do_action( 'graphql_register_types_late', $registry );
	}

	/** Notes what WPGraphQL hung on graphql_register_types since before_registry(), in case the schema is built again. */
	public static function remember_core(): void {
		remove_action( 'graphql_register_types', array( __CLASS__, 'remember_core' ), PHP_INT_MIN );
		self::$core = array_diff_key( self::callbacks( 'graphql_register_types' ), self::$core );
	}

	/**
	 * Runs code while some callbacks of a hook are taken off it.
	 *
	 * @param string                                             $hook Hook name.
	 * @param array<array{function:mixed,priority:int,args:int}> $held Callbacks (from callbacks()).
	 * @param callable                                           $run  Code.
	 */
	private static function hold( string $hook, array $held, callable $run ): void {
		$held = array_filter( $held, static fn( array $callback ): bool => is_callable( $callback['function'] ) );
		foreach ( $held as $callback ) {
			remove_action( $hook, $callback['function'], $callback['priority'] );
		}
		$run();
		foreach ( $held as $callback ) {
			add_action( $hook, $callback['function'], $callback['priority'], $callback['args'] );
		}
	}

	/**
	 * Whether only WPGraphQL and Flux GraphQL work with the registry. Types and fields another plugin registers may
	 * rely on the WordPress types.
	 *
	 * @param \WPGraphQL\Registry\TypeRegistry $registry Type registry.
	 */
	private static function alone( \WPGraphQL\Registry\TypeRegistry $registry ): bool {
		if ( 'embedded' !== flx_gql_state()['source'] ) {
			return false;
		}
		$kit = str_replace( '\\', '/', (string) realpath( dirname( __DIR__ ) ) ) . '/';
		foreach ( array( 'init_graphql_type_registry', 'graphql_register_initial_types', 'graphql_register_types', 'graphql_register_types_late', 'graphql_type_registry', 'graphql_get_type_registry', 'graphql_schema', 'graphql_get_schema' ) as $hook ) {
			foreach ( self::callbacks( $hook ) as $callback ) {
				$fn = $callback['function'];
				if ( is_array( $fn ) && ( ( $fn[0] ?? null ) === $registry || ( $fn[0] ?? null ) instanceof \WPGraphQL\Deprecated ) ) {
					continue;
				}
				if ( ! is_callable( $fn ) || ! str_starts_with( str_replace( '\\', '/', flx_gql_callable_file( $fn ) ), $kit ) ) {
					return false;
				}
			}
		}
		return true;
	}

	/**
	 * Fires a registration hook of the kit for the parts of this request.
	 *
	 * @param non-empty-string $hook flx_gql_register_core or flx_gql_register.
	 */
	public static function register( string $hook ): void {
		$held = array();
		foreach ( self::callbacks( $hook ) as $id => $callback ) {
			if ( isset( self::$ran[ $id ] ) || ! self::wanted( $hook, $callback['function'] ) ) {
				$held[] = $callback;
			} else {
				self::$ran[ $id ] = true;
			}
		}
		self::hold( $hook, $held, static fn() => do_action( $hook ) ); // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.DynamicHooknameFound -- the two hooks of the kit.
	}

	/**
	 * Whether a registration callback belongs to this request.
	 *
	 * @param string $hook     Registration hook.
	 * @param mixed  $callback Callback.
	 */
	private static function wanted( string $hook, $callback ): bool {
		if ( null === self::$parts ) {
			return true;
		}
		$part = self::part_of( $hook, $callback );
		return '' === $part || isset( self::$parts[ $part ] );
	}

	/**
	 * Part a registration callback fills; '' = it always runs: the kit's shared types, packages without a list, and
	 * what a package hangs on flx_gql_register_core (Flux AI keeps its keys out of the generated settings types there).
	 *
	 * @param string $hook     Registration hook.
	 * @param mixed  $callback Callback.
	 */
	public static function part_of( string $hook, $callback ): string {
		if ( 'flx_gql_register' !== $hook ) {
			$own = array(
				'flx_gql_register_settings_types' => 'settings',
				'flx_gql_register_cart_schema'    => 'cart',
				'flx_gql_register_panel_schema'   => 'panel',
			);
			return is_string( $callback ) ? $own[ $callback ] ?? '' : '';
		}
		if ( ! is_callable( $callback ) ) {
			return '';
		}
		$slug = basename( flx_gql_owner_of_file( flx_gql_callable_file( $callback ) ) );
		return 'flx-graphql' !== $slug && isset( flx_gql_persisted()['parts'][ $slug ] ) ? $slug : '';
	}

	/**
	 * Callbacks of a hook in the order they run.
	 *
	 * @param string $hook Hook name.
	 * @return array<string,array{function:mixed,priority:int,args:int}>
	 */
	private static function callbacks( string $hook ): array {
		global $wp_filter;
		$object = is_array( $wp_filter ) ? ( $wp_filter[ $hook ] ?? null ) : null;
		$out    = array();
		if ( $object instanceof WP_Hook ) {
			foreach ( (array) $object->callbacks as $priority => $callbacks ) {
				foreach ( is_array( $callbacks ) ? $callbacks : array() as $key => $callback ) {
					$callback = flx_gql_arr( $callback );

					$out[ $hook . ' ' . $priority . ' ' . $key ] = array(
						'function' => $callback['function'] ?? null,
						'priority' => (int) $priority,
						'args'     => flx_gql_int( $callback['accepted_args'] ?? 1, 1 ),
					);
				}
			}
		}
		return $out;
	}

	/**
	 * WPGraphQL takes the registry before the operations are known; a schema built anew has another one.
	 *
	 * @param mixed $request Request.
	 */
	public static function use_current_registry( $request ): void {
		if ( $request instanceof \WPGraphQL\Request ) {
			$request->type_registry              = \WPGraphQL::get_type_registry();
			$request->app_context->type_registry = $request->type_registry;
		}
	}

	/**
	 * Validates the documents against the registered parts. If one does not fit, the complete schema takes over.
	 *
	 * @param mixed $response Answer so far (null = none).
	 * @param mixed $request  Request.
	 * @return mixed
	 */
	public static function check( $response, $request ) {
		if ( null !== $response || null === self::$parts || ! $request instanceof \WPGraphQL\Request ) {
			return $response;
		}
		foreach ( self::documents( $request->params ) as $document ) {
			if ( ! self::fits( $request->schema, $document ) ) {
				self::everything();
				$request->schema = \WPGraphQL::get_schema();
				self::use_current_registry( $request );
				return $response;
			}
		}
		self::$checked = true;
		return $response;
	}

	/**
	 * Whether every type, field and argument of a document exists. The generator validated it completely.
	 *
	 * @param \GraphQL\Type\Schema $schema   Schema.
	 * @param string               $document Document.
	 */
	private static function fits( \GraphQL\Type\Schema $schema, string $document ): bool {
		$rules = array(
			new \GraphQL\Validator\Rules\KnownTypeNames(),
			new \GraphQL\Validator\Rules\FieldsOnCorrectType(),
			new \GraphQL\Validator\Rules\ScalarLeafs(),
			new \GraphQL\Validator\Rules\KnownArgumentNames(),
			new \GraphQL\Validator\Rules\ProvidedRequiredArguments(),
			new \GraphQL\Validator\Rules\VariablesAreInputTypes(),
			new \GraphQL\Validator\Rules\VariablesInAllowedPosition(),
			new \GraphQL\Validator\Rules\ValuesOfCorrectType(),
			new FLXGQL_Type_Map_Rule(),
		);
		try {
			$ast = \GraphQL\Language\Parser::parse( $document, array( 'noLocation' => true ) );
			return array() === \GraphQL\Validator\DocumentValidator::validate( $schema, $ast, $rules );
		} catch ( \Throwable $e ) {
			return false;
		}
	}

	/** Whether check() validated the documents of the running request. */
	public static function checked(): bool {
		return self::$checked;
	}

	/**
	 * Documents of a request or batch.
	 *
	 * @param mixed $params OperationParams, or a list of them.
	 * @return list<string>
	 */
	private static function documents( $params ): array {
		$out = array();
		foreach ( is_array( $params ) ? $params : array( $params ) as $operation ) {
			$out[] = $operation instanceof \GraphQL\Server\OperationParams ? flx_gql_str( $operation->query ) : '';
		}
		return $out;
	}

	/**
	 * Rules of an HTTP request that runs shipped operations only: the limits and the allowlist are for documents
	 * visitors write, and a validated document is not validated again.
	 *
	 * @param mixed $config Server configuration.
	 */
	public static function http_rules( $config ): void {
		if ( ! $config instanceof \GraphQL\Server\ServerConfig || ! flx_gql_persisted_only() ) {
			return;
		}
		$rules = $config->getValidationRules();
		if ( is_array( $rules ) ) {
			$config->setValidationRules( self::$checked ? self::without_standard( self::without_limits( $rules ) ) : self::without_limits( $rules ) );
		}
	}

	/**
	 * Rules of a graphql() call in PHP with a shipped document (a panel page printing its first data). They are
	 * chosen before the schema is, so the standard rules decide when they run (FLXGQL_Standard_Rules).
	 *
	 * @param mixed $rules   Rules.
	 * @param mixed $request Request.
	 * @return mixed
	 */
	public static function php_rules( $rules, $request ) {
		$document = $request instanceof \WPGraphQL\Request && is_array( $request->data ) ? flx_gql_str( $request->data['query'] ?? '' ) : '';
		if ( '' === $document || ! is_array( $rules ) || flx_gql_is_request() || ! isset( flx_gql_persisted()['queries'][ hash( 'sha256', $document ) ] ) ) {
			return $rules;
		}
		$standard = array_intersect_key( $rules, \GraphQL\Validator\DocumentValidator::defaultRules() );
		return array( 'flx_standard' => new FLXGQL_Standard_Rules( $standard ) ) + self::without_standard( self::without_limits( $rules ) );
	}

	/**
	 * Rules without the query limits and the allowlist.
	 *
	 * @param array<mixed> $rules Rules.
	 * @return array<\GraphQL\Validator\Rules\ValidationRule>
	 */
	private static function without_limits( array $rules ): array {
		unset( $rules['flx_allowlist'], $rules['flx_query_complexity'], $rules['flx_query_depth'], $rules['query_depth'] );
		return array_filter( $rules, static fn( $rule ): bool => $rule instanceof \GraphQL\Validator\Rules\ValidationRule );
	}

	/**
	 * Rules without what check() and the generator already made sure of. Rules of other plugins stay.
	 *
	 * @param array<\GraphQL\Validator\Rules\ValidationRule> $rules Rules.
	 * @return array<\GraphQL\Validator\Rules\ValidationRule>
	 */
	private static function without_standard( array $rules ): array {
		unset( $rules['disable_introspection'] ); // The generator refuses introspection in shipped operations.
		if ( 'embedded' === flx_gql_state()['source'] ) {
			unset( $rules['require_authentication'] ); // Off in the embedded copy (loader.php).
		}
		return array_diff_key( $rules, \GraphQL\Validator\DocumentValidator::defaultRules() );
	}
}
FLXGQL_Parts::init();

if ( class_exists( 'GraphQL\Validator\Rules\ValidationRule' ) ) {
	/**
	 * An answer that can be of several types (interface, union) makes graphql-php read every registered type. If one of
	 * them refers to a part that is not registered (a package without a list may), the answer would break there: this
	 * reads them before, while the complete schema can still take over.
	 */
	final class FLXGQL_Type_Map_Rule extends \GraphQL\Validator\Rules\ValidationRule {

		/**
		 * Visitor.
		 *
		 * @param \GraphQL\Validator\QueryValidationContext $context Context.
		 * @return array<string,mixed>
		 */
		public function getVisitor( \GraphQL\Validator\QueryValidationContext $context ): array { // phpcs:ignore WordPress.NamingConventions.ValidFunctionName.MethodNameInvalid
			return array(
				\GraphQL\Language\AST\NodeKind::FIELD => static function () use ( $context ): void {
					$type = $context->getType();
					if ( null !== $type && \GraphQL\Type\Definition\Type::getNamedType( $type ) instanceof \GraphQL\Type\Definition\AbstractType ) {
						$context->getSchema()->getTypeMap();
					}
				},
			);
		}
	}

	/**
	 * GraphQL's standard rules, left out for a document that FLXGQL_Parts::check() validated.
	 */
	final class FLXGQL_Standard_Rules extends \GraphQL\Validator\Rules\ValidationRule {

		/**
		 * @param array<mixed> $rules Standard rules.
		 */
		public function __construct( private array $rules ) {}

		/**
		 * Visitor.
		 *
		 * @param \GraphQL\Validator\QueryValidationContext $context Context.
		 * @return array<string,mixed>
		 */
		public function getVisitor( \GraphQL\Validator\QueryValidationContext $context ): array { // phpcs:ignore WordPress.NamingConventions.ValidFunctionName.MethodNameInvalid
			if ( FLXGQL_Parts::checked() ) {
				return array();
			}
			$visitors = array();
			foreach ( $this->rules as $rule ) {
				if ( $rule instanceof \GraphQL\Validator\Rules\ValidationRule ) {
					$visitors[] = $rule->getVisitor( $context );
				}
			}
			return \GraphQL\Language\Visitor::visitInParallel( $visitors );
		}
	}
}
