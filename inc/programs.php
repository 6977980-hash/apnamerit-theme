<?php
/**
 * Program pages (ideas 2026-12-02 #1): one cross-university closing-merit table per popular program.
 * [am_program_merit program="computer-science"]
 * Config: data/programs.json (slug, name, match regex). Rows = each university's predictor rows
 * (default list + category, newest official year per program: am_predict_rows), filtered by `match`.
 * Page text in data/pages.json is written by scripts/program_pages.py from the same data.
 */

defined( 'ABSPATH' ) || exit;

/** Program config from data/programs.json, or []. */
function am_program( string $slug ): array {
	foreach ( (array) ( am_data( 'programs' )['programs'] ?? array() ) as $p ) {
		if ( ( $p['slug'] ?? '' ) === $slug ) {
			return (array) $p;
		}
	}
	return array();
}

/**
 * Rows of every university for a program, grouped by university.
 *
 * @return array<int, array> uni, short, name, url, calc, program, campus, shift, ref, year, list, category, source_url, archive_url
 */
function am_program_rows( array $prog ): array {
	$re  = '/' . str_replace( '/', '\/', (string) ( $prog['match'] ?? '' ) ) . '/i';
	$out = array();
	if ( '' === (string) ( $prog['match'] ?? '' ) ) {
		return $out;
	}
	foreach ( am_unis() as $slug => $uni ) {
		$list = (string) ( $uni['defaults']['list'] ?? 'Final' );
		$cat  = (string) ( $uni['defaults']['category'] ?? 'Open merit' );
		foreach ( am_predict_rows( $uni ) as $r ) {
			if ( ! preg_match( $re, $r['program'] ) ) {
				continue;
			}
			$src = array();
			foreach ( (array) ( $uni['merit'] ?? array() ) as $m ) {
				if ( (int) ( $m['year'] ?? 0 ) === $r['year'] && ( $m['program'] ?? '' ) === $r['program'] && (string) ( $m['campus'] ?? '' ) === $r['campus']
					&& (string) ( $m['shift'] ?? '' ) === $r['shift'] && ( $m['list'] ?? '' ) === $list && ( $m['category'] ?? '' ) === $cat ) {
					$src = $m;
					break;
				}
			}
			$path  = (string) ( $uni['meritlist_path'] ?? '' );
			$out[] = array(
				'uni'         => (string) $slug,
				'short'       => (string) ( $uni['short'] ?? $slug ),
				'name'        => (string) ( $uni['name'] ?? $slug ),
				'url'         => '' !== $path ? $path . ( '' !== $r['anchor'] ? '#' . $r['anchor'] : '' ) : '',
				'calc'        => (string) ( $uni['calculator_path'] ?? '' ),
				'program'     => $r['program'],
				'campus'      => $r['campus'],
				'shift'       => $r['shift'],
				'ref'         => $r['ref'],
				'year'        => $r['year'],
				'list'        => $list,
				'category'    => $cat,
				'source_url'  => (string) ( $src['source_url'] ?? '' ),
				'archive_url' => (string) ( $src['archive_url'] ?? '' ),
			);
		}
	}
	// Grouped by university (each has its own formula, audit V-07), the group with the highest closing first.
	$max = array();
	foreach ( $out as $r ) {
		$max[ $r['uni'] ] = max( $max[ $r['uni'] ] ?? 0, $r['ref'] );
	}
	usort( $out, fn( $a, $b ) => $max[ $b['uni'] ] <=> $max[ $a['uni'] ] ?: strcmp( $a['short'], $b['short'] ) ?: $b['ref'] <=> $a['ref'] );
	return $out;
}

// ------------------------------------------------------------------ [am_program_merit]
function am_sc_program_merit( $atts ): string {
	$atts = shortcode_atts( array( 'program' => '' ), (array) $atts, 'am_program_merit' );
	$prog = am_program( sanitize_title( (string) $atts['program'] ) );
	$rows = $prog ? am_program_rows( $prog ) : array();
	if ( ! $rows ) {
		return am_stub( 'am_program_merit', $atts );
	}
	$name = (string) $prog['name'];
	$body = '';
	$unis = array();
	foreach ( $rows as $r ) {
		$where = trim( $r['campus'] . ( '' !== $r['shift'] ? ', ' . $r['shift'] : '' ), ', ' );
		$uni   = '' !== $r['url'] ? '<a href="' . esc_url( $r['url'] ) . '">' . esc_html( $r['short'] ) . '</a>' : esc_html( $r['short'] );
		$body .= '<tr><th scope="row">' . $uni . ( '' !== $where ? '<br><small>' . esc_html( $where ) . '</small>' : '' ) . '</th>'
			. '<td><strong>' . esc_html( am_pct( $r['ref'] ) ) . '</strong></td>'
			. '<td>' . esc_html( $r['year'] . ', ' . am_list_label( $r['list'] ) ) . '</td>'
			. '<td>' . esc_html( $r['program'] ) . '</td></tr>';
		$unis[ $r['uni'] ] = $r;
	}
	$out = '<div class="am-table-wrap"><table class="am-table"><caption>' . esc_html( $name . ': closing merit at each university, grouped by university (each has its own formula)' ) . '</caption>'
		. '<thead><tr><th scope="col">University, campus</th><th scope="col">Closing</th><th scope="col">Year, list</th><th scope="col">Program</th></tr></thead><tbody>' . $body . '</tbody></table></div>';

	// What each university's figure is: its list and category (they are not on one scale).
	$how  = '';
	$calc = '';
	$none = ''; // universities without a calculator here: their formula is on the merit list page
	$src  = '';
	$seen = array();
	foreach ( $unis as $slug => $r ) {
		$how .= '<li><strong>' . esc_html( $r['name'] ) . ':</strong> ' . esc_html( am_list_label( $r['list'] ) . ', ' . am_cat_label( $r['category'] ) ) . '.</li>';
		if ( '' !== $r['calc'] ) {
			$calc .= ( '' !== $calc ? ' · ' : '' ) . '<a href="' . esc_url( $r['calc'] ) . '">' . esc_html( $r['short'] ) . '</a>';
		} elseif ( '' !== $r['url'] ) {
			$none .= ' For ' . esc_html( $r['short'] ) . ', the formula is on the <a href="' . esc_url( home_url( strtok( $r['url'], '#' ) ) ) . '">' . esc_html( $r['short'] ) . ' merit list</a> page.';
		}
	}
	foreach ( $rows as $r ) {
		if ( '' === $r['source_url'] || isset( $seen[ $r['source_url'] ] ) ) {
			continue;
		}
		$seen[ $r['source_url'] ] = true;
		$src .= '<li>' . esc_html( $r['short'] . ' ' . $r['year'] ) . ': ' . am_source_link( $r['source_url'], $r['archive_url'] ) . '</li>';
	}
	$out .= '<h2 id="how-to-read">How to read this table</h2>'
		. '<p>Each university works out the aggregate with its own formula and entry test, so the same percentage does not mean the same thing everywhere: 80% at one university is not 80% at another. Compare your own aggregate for each university with that university\'s row. Every figure is the official closing merit of the list named below, for the newest year the university has published.</p>'
		. '<ul>' . $how . '</ul>'
		. '<h2 id="your-aggregate">Check your own aggregate</h2>'
		. '<p>Enter your marks once in the <a href="/aggregate-calculator/">all-universities aggregate calculator</a> to see your aggregate for each of them, or open one calculator: ' . $calc . '.' . $none . ' The <a href="/predictor/">merit predictor</a> then marks every program Strong, Borderline or Unlikely.</p>'
		. '<h2 id="sources-table">Official documents behind the table</h2><ul>' . $src . '</ul>';
	return $out;
}

add_action( 'init', fn() => add_shortcode( 'am_program_merit', 'am_sc_program_merit' ) );
