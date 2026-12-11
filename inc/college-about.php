<?php
/**
 * "About <college>" section on college pages (AdSense review 2026-12-10, low value content):
 * hand-written text per college from data/college_profiles.json (teaching hospitals and seats from
 * PM&DC, special notes from UHS/PM&DC notices, and what the lists show for that college), plus a
 * live same-stage line once UHS publishes a newer list than the one the text was written against.
 *
 * @package apnamerit
 */

defined( 'ABSPATH' ) || exit;

/** Profile entry for a college slug, or an empty array. */
function am_college_profile( string $slug ): array {
	$all = am_data( 'college_profiles' );
	$p   = $all[ $slug ] ?? array();
	return is_array( $p ) && ! empty( $p['about'] ) ? $p : array();
}

/**
 * Open-merit closing of a college in list $no of $year from the university's trail
 * (`list_trail` for public MBBS, `private_trail` for private MBBS/BDS); null when missing.
 */
function am_trail_closing( array $uni, string $campus, string $program, int $year, int $no ): ?float {
	foreach ( array( 'list_trail', 'private_trail' ) as $key ) {
		foreach ( (array) ( $uni[ $key ] ?? array() ) as $r ) {
			if ( ( $r['campus'] ?? '' ) === $campus && ( $r['program'] ?? '' ) === $program && (int) ( $r['year'] ?? 0 ) === $year && (int) ( $r['list_no'] ?? 0 ) === $no ) {
				return (float) $r['closing'];
			}
		}
	}
	return null;
}

/** Newest (year, list number) in the trail for one college, or (0, 0). */
function am_trail_newest( array $uni, string $campus, string $program ): array {
	$best = array( 0, 0 );
	foreach ( array( 'list_trail', 'private_trail' ) as $key ) {
		foreach ( (array) ( $uni[ $key ] ?? array() ) as $r ) {
			if ( ( $r['campus'] ?? '' ) !== $campus || ( $r['program'] ?? '' ) !== $program ) {
				continue;
			}
			$k = array( (int) $r['year'], (int) $r['list_no'] );
			if ( $k > $best ) {
				$best = $k;
			}
		}
	}
	return $best;
}

function am_college_about_html( array $uni, string $slug, string $campus, string $short, string $program ): string {
	$p = am_college_profile( $slug );
	if ( ! $p ) {
		return '';
	}
	$html = '<section class="am-about-college"><h2>' . esc_html( 'About ' . $short ) . '</h2>' . wp_kses_post( (string) $p['about'] );
	$as   = (array) ( $p['as_of'] ?? array() );
	list( $y, $n ) = am_trail_newest( $uni, $campus, $program );
	if ( $as && $y && array( $y, $n ) > array( (int) ( $as['year'] ?? 0 ), (int) ( $as['list'] ?? 0 ) ) ) {
		$now  = am_trail_closing( $uni, $campus, $program, $y, $n );
		$then = am_trail_closing( $uni, $campus, $program, $y - 1, $n );
		if ( null !== $now && null !== $then ) {
			$d     = round( $now, 2 ) - round( $then, 2 );
			$html .= '<p>Newest list: the ' . esc_html( am_ordinal( $n ) . ' ' . $y ) . ' list closed at <strong>' . esc_html( am_pct( $now ) ) . '</strong>, against ' . esc_html( am_pct( $then ) ) . ' in the ' . esc_html( am_ordinal( $n ) . ' ' . ( $y - 1 ) ) . ' list (' . esc_html( ( $d >= 0 ? '+' : '' ) . number_format( $d, 2 ) ) . ' points).</p>';
		}
	}
	return $html . '</section>';
}
