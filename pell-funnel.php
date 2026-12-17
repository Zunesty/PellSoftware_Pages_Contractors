<?php
/**
 * Plugin Name: Pell Funnel (Contractors)
 * Description: Serves the Pell contractor landing page and booking page at /go/contractors/ and /go/contractors/qualified/, outside the theme. Built by Zunesty.
 * Version: 1.0.0
 * Author: Zunesty
 * Requires PHP: 7.4
 */

if ( ! defined( 'ABSPATH' ) ) { exit; }

// URL path for the landing page (no leading/trailing slash). The booking page is this + "/qualified".
if ( ! defined( 'PELL_FUNNEL_BASE' ) ) { define( 'PELL_FUNNEL_BASE', 'go/contractors' ); }

function pell_funnel_rewrite() {
	$base = preg_quote( PELL_FUNNEL_BASE, '#' );
	add_rewrite_rule( '^' . $base . '/?$', 'index.php?pell_funnel=landing', 'top' );
	add_rewrite_rule( '^' . $base . '/qualified/?$', 'index.php?pell_funnel=qualified', 'top' );
}
add_action( 'init', 'pell_funnel_rewrite' );

add_filter( 'query_vars', function ( $vars ) { $vars[] = 'pell_funnel'; return $vars; } );

// Keep WordPress from "correcting" our URLs to a similar post.
add_filter( 'redirect_canonical', function ( $redirect ) {
	return get_query_var( 'pell_funnel' ) ? false : $redirect;
} );

add_action( 'template_redirect', function () {
	$page = get_query_var( 'pell_funnel' );
	if ( ! in_array( $page, array( 'landing', 'qualified' ), true ) ) { return; }

	// Always serve with a trailing slash so the form's relative redirect works.
	$path = isset( $_SERVER['REQUEST_URI'] ) ? wp_parse_url( wp_unslash( $_SERVER['REQUEST_URI'] ), PHP_URL_PATH ) : '';
	if ( $path && substr( $path, -1 ) !== '/' ) {
		$qs = isset( $_SERVER['QUERY_STRING'] ) && $_SERVER['QUERY_STRING'] !== '' ? '?' . wp_unslash( $_SERVER['QUERY_STRING'] ) : '';
		wp_redirect( $path . '/' . $qs, 301 );
		exit;
	}

	$file = plugin_dir_path( __FILE__ ) . 'pages/' . $page . '.html';
	if ( ! is_readable( $file ) ) { return; }
	$html = file_get_contents( $file );
	$html = str_replace( array( 'href="/assets/', 'src="/assets/' ),
		array( 'href="' . plugins_url( 'assets/', __FILE__ ), 'src="' . plugins_url( 'assets/', __FILE__ ) ), $html );

	status_header( 200 );
	nocache_headers();
	header( 'Content-Type: text/html; charset=utf-8' );
	header( 'X-Robots-Tag: noindex, nofollow' );
	echo $html; // phpcs:ignore WordPress.Security.EscapeOutput -- static file shipped with this plugin
	exit;
} );

// Keep these pages out of WordPress/Yoast/RankMath sitemaps (they aren't posts, but be explicit).
add_filter( 'wp_robots', function ( $robots ) {
	if ( get_query_var( 'pell_funnel' ) ) { $robots['noindex'] = true; $robots['nofollow'] = true; }
	return $robots;
} );

register_activation_hook( __FILE__, function () { pell_funnel_rewrite(); flush_rewrite_rules(); } );
register_deactivation_hook( __FILE__, function () { flush_rewrite_rules(); } );
