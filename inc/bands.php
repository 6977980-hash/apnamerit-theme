<?php
/**
 * [am_bands uni="" list="" category="" shift=""] (shift: e.g. "Fall intake" keeps Spring lists out) — aggregate bands (GSC recheck 2026-12-11, idea #6).
 *
 * "If your aggregate is X–Y%, these programs closed in that range": newest year of the
 * university, one row per program/campus/shift (lowest closing of the chosen list and
 * category), grouped in 2-point bands from the highest closing down. Computed from
 * data/universities/<slug>.json, so new merit rows show up by themselves.
 *
 * @package apnamerit
 */

defined( 'ABSPATH' ) || exit;

/**
 * Rows for the bands: newest year, given list (any if empty) and category, lowest closing per program+campus+shift.
 *
 * @return array<int, array{name: string, closing: float, source_url: string}>
 */
function am_band_rows( array $uni, string $list, string $cat, string $shift = '' ): array {
	$rows = array_filter(
		(array) ( $uni['merit'] ?? array() ),
		fn( $r ) => is_numeric( $r['closing'] ?? null ) && ( '' === $list || ( $r['list'] ?? '' ) === $list ) && ( '' === $cat || ( $r['category'] ?? '' ) === $cat ) && ( '' === $shift || ( $r['shift'] ?? '' ) === $shift )
	);
	if ( ! $rows ) {
		return array();
	}
	$year = max( array_map( fn( $r ) => (int) $r['year'], $rows ) );
	$by   = array();
	foreach ( $rows as $r ) {
		if ( (int) $r['year'] !== $year ) {
			continue;
		}
		$campus = (string) ( $r['campus'] ?? '' );
		$shift  = (string) ( $r['shift'] ?? '' );
		$key    = $r['program'] . '|' . $campus . '|' . $shift;
		if ( isset( $by[ $key ] ) && $by[ $key ]['closing'] <= (float) $r['closing'] ) {
			continue;
		}
		$extra = array();
		if ( $campus && ! preg_match( '/^(Lahore \(main\)|Main campus, Karachi)$/', $campus ) ) {
			$extra[] = preg_replace( '/ campus$/', '', $campus );
		}
		if ( in_array( $shift, array( 'Evening', 'Afternoon' ), true ) ) {
			$extra[] = strtolower( $shift );
		}
		$by[ $key ] = array(
			'name'       => (string) $r['program'] . ( $extra ? ' (' . implode( ', ', $extra ) . ')' : '' ),
			'closing'    => (float) $r['closing'],
			'source_url' => (string) ( $r['source_url'] ?? '' ),
			'year'       => $year,
		);
	}
	$out = array_values( $by );
	usort( $out, fn( $a, $b ) => $b['closing'] <=> $a['closing'] );
	return $out;
}

/** Shortcode handler. */
function am_sc_bands( $atts ): string {
	$atts = shortcode_atts( array( 'uni' => '', 'list' => '', 'category' => '', 'shift' => '', 'width' => '2' ), (array) $atts, 'am_bands' );
	$uni  = am_uni( am_uni_attr( $atts ) );
	$rows = am_band_rows( $uni, (string) $atts['list'], (string) $atts['category'], (string) $atts['shift'] );
	if ( count( $rows ) < 3 ) {
		return '';
	}
	$w    = max( 1, (int) $atts['width'] );
	$top  = (int) ( ceil( $rows[0]['closing'] / $w ) * $w );
	$n    = count( $rows );
	$i    = 0;
	$body = '';
	for ( $hi = $top; $i < $n; $hi -= $w ) {
		$lo    = $hi - $w;
		$start = $i;
		$band  = array();
		while ( $i < $n && $rows[ $i ]['closing'] >= $lo ) {
			$band[] = $rows[ $i ];
			++$i;
		}
		if ( ! $band ) {
			continue;
		}
		$names = array_map( fn( $r ) => esc_html( $r['name'] ) . ' ' . esc_html( am_pct( $r['closing'] ) ), array_slice( $band, 0, 3 ) );
		$more  = count( $band ) > 3 ? ' and ' . ( count( $band ) - 3 ) . ' more' : '';
		$body .= '<tr><th scope="row">' . esc_html( $lo . '–' . $hi . '%' ) . '</th><td>' . count( $band ) . '</td><td>' . implode( '; ', $names ) . esc_html( $more ) . '</td><td>' . esc_html( ( $n - $start ) . ' of ' . $n ) . '</td></tr>';
	}
	$year = (int) $rows[0]['year'];
	$cap  = ( $uni['short'] ?? '' ) . ' ' . $year . ': programs by closing-merit band'
		. ( '' !== $atts['category'] ? ' (' . am_cat_label( (string) $atts['category'] ) . ( '' !== $atts['list'] ? ', ' . am_list_label( (string) $atts['list'] ) : '' ) . ')' : '' );
	return '<div class="am-table-wrap"><table class="am-table"><caption>' . esc_html( $cap ) . '</caption>'
		. '<thead><tr><th scope="col">Your aggregate</th><th scope="col">Programs</th><th scope="col">Closed in this band (highest first)</th><th scope="col">Programs you clear at the top of the band</th></tr></thead><tbody>'
		. $body . '</tbody></table></div>'
		. '<p class="am-muted">A program is within reach if your aggregate is at or above its closing merit; within about ' . esc_html( rtrim( rtrim( number_format( am_uni_band( $uni ), 1 ), '0' ), '.' ) ) . ' points below is borderline. Source: ' . am_source_link( (string) $rows[0]['source_url'] ) . ' and the table above.</p>';
}

add_action( 'init', fn() => add_shortcode( 'am_bands', 'am_sc_bands' ) );
