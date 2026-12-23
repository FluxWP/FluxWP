<?php
// Flux Certificates: return types for the untyped helpers the GraphQL services call.
// PHPStan reads the stubs instead of those sources (strict-packages.php stubFiles).
return array(
	'stubFiles' => array(
		__DIR__ . '/../stubs/flx-certificates.php',
		__DIR__ . '/../../tests/wp-graphql/flx-certificates/phpstan-stubs.php',
	),
);
