<?php
/**
 * Google AdSense (owner request 2026-11-30). Publisher ID lives in data/site.json `adsense.client`.
 *
 * - <meta name="google-adsense-account"> on every page (site verification).
 * - adsbygoogle.js loads like GTM: on the first interaction or 4 s after the load event, so it never
 *   touches first paint, LCP or TBT. Not loaded on 404s or the no-ads pages in `adsense.no_ads_paths`.
 *   /embed/<slug>/ widgets have their own template without wp_head(), so no ads on other sites.
 * - /ads.txt is served as text/plain from here (no static file in public_html).
 * - am_ad( 'position' ) / [am_ad pos="..."] prints a manual unit only when `adsense.slots.<position>`
 *   holds a slot ID; otherwise it prints nothing (no empty boxes). Each unit reserves its height in CSS
 *   (.am-ad) so CLS stays 0. Auto ads stay off in the AdSense account.
 */

defined( 'ABSPATH' ) || exit;

/** Valid client ID ("ca-pub-<16 digits>") from site.json, or '' when none is set. */
function am_adsense_client(): string {
	$id = (string) am_site( 'adsense.client', '' );
	return preg_match( '/^ca-pub-\d{10,20}$/', $id ) ? $id : '';
}

/** True when this request may carry ads (not 404, not a no-ads page). */
function am_ads_allowed(): bool {
	if ( '' === am_adsense_client() || is_404() ) {
		return false;
	}
	$path = trailingslashit( am_request_path() );
	return ! in_array( $path, (array) am_site( 'adsense.no_ads_paths', array() ), true );
}

add_action(
	'wp_head',
	function () {
		$id = am_adsense_client();
		if ( '' === $id ) {
			return;
		}
		echo '<meta name="google-adsense-account" content="' . esc_attr( $id ) . '">' . "\n";
		if ( ! am_ads_allowed() ) {
			return;
		}
		$src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' . $id;
		echo '<script>(function(){var d=0,e=["scroll","pointerdown","keydown","mousemove","touchstart"];function l(){if(d)return;d=1;e.forEach(function(n){removeEventListener(n,g,{passive:true})});'
			. 'var s=document.createElement("script");s.async=true;s.crossOrigin="anonymous";s.src=' . wp_json_encode( $src, JSON_UNESCAPED_SLASHES ) . ';document.head.appendChild(s)}'
			. 'function g(){setTimeout(l,50)}e.forEach(function(n){addEventListener(n,g,{passive:true})});'
			. 'function t(){setTimeout(l,4000)}"complete"===document.readyState?t():addEventListener("load",t)})()</script>' . "\n"; // phpcs:ignore WordPress.Security.EscapeOutput -- ID validated, URL JSON-encoded
	},
	2
);

/** ads.txt line(s) for the publisher. */
function am_ads_txt(): string {
	$id = am_adsense_client();
	return '' === $id ? '' : 'google.com, ' . substr( $id, 3 ) . ', DIRECT, f08c47fec0942fa0' . "\n";
}

add_action(
	'template_redirect',
	function () {
		if ( '/ads.txt' !== am_request_path() || '' === am_ads_txt() ) {
			return;
		}
		status_header( 200 );
		header( 'Content-Type: text/plain; charset=utf-8' );
		header( 'Cache-Control: public, max-age=3600' );
		echo am_ads_txt(); // phpcs:ignore WordPress.Security.EscapeOutput -- plain text
		exit;
	},
	-2
);

/**
 * One manual ad unit for a named position (e.g. list_before, list_after, calc_result, guide_intro,
 * guide_mid). Returns '' until site.json adsense.slots.<pos> has a numeric slot ID.
 */
function am_ad( string $pos ): string {
	$slot = (string) am_site( 'adsense.slots.' . $pos, '' );
	if ( ! preg_match( '/^\d{6,20}$/', $slot ) || ! am_ads_allowed() ) {
		return '';
	}
	return '<div class="am-ad" aria-label="Advertisement"><ins class="adsbygoogle" style="display:block" data-ad-client="' . esc_attr( am_adsense_client() ) . '" data-ad-slot="' . esc_attr( $slot ) . '" data-ad-format="auto" data-full-width-responsive="true"></ins>'
		. '<script>(adsbygoogle=window.adsbygoogle||[]).push({});</script></div>';
}

add_shortcode(
	'am_ad',
	function ( $atts ) {
		$atts = shortcode_atts( array( 'pos' => '' ), $atts );
		return am_ad( sanitize_key( (string) $atts['pos'] ) );
	}
);
