<?php
/**
 * Homepage layout ("/" entry with "template": "home"): a tool-first page instead of a link list.
 *
 *   hero          H1, lead, live counts, the MDCAT calculator with university pills
 *   chances       "What can I get with my aggregate?" → /predictor/?agg=&uni=
 *   top merits    highest official closing merit per university (newest year)
 *   universities  one card per university: formula + calculator / merit-list buttons
 *   steps, guides
 *
 * Every number is computed from data/*.json (no typed figures), so it stays true as data grows.
 */

defined( 'ABSPATH' ) || exit;

/** Two-letter badge text for a university card. */
function am_home_badge( array $uni ): string {
	if ( 'uhs' === ( $uni['slug'] ?? '' ) ) {
		return 'MD';
	}
	$short = preg_replace( '/[^A-Za-z ]/', '', (string) ( $uni['short'] ?? '' ) );
	$words = array_values( array_filter( explode( ' ', $short ) ) );
	return strtoupper( count( $words ) > 1 ? $words[0][0] . $words[1][0] : substr( $words[0] ?? '?', 0, 2 ) );
}

/** Live counts for the hero: calculators, programs in the predictor, closing-merit records. */
function am_home_counts(): array {
	$calc = 0;
	$rec  = 0;
	$prog = 0;
	foreach ( am_unis() as $uni ) {
		$calc += ! empty( $uni['calculator_path'] ) && ! empty( $uni['formulas'] ) ? 1 : 0;
		$rec  += count( array_filter( (array) ( $uni['merit'] ?? array() ), fn( $r ) => is_numeric( $r['closing'] ?? null ) && ! empty( $r['source_url'] ) ) );
		$prog += count( am_predict_rows( $uni ) );
	}
	return array(
		'calc' => $calc,
		'prog' => $prog,
		'rec'  => $rec,
	);
}

/** Hero: H1, lead, counts, calculator card. */
function am_home_hero( array $page ): string {
	$h1     = am_tokens( (string) ( $page['h1'] ?? $page['title'] ?? '' ) );
	$n      = am_home_counts();
	$pills  = '';
	$order  = array( 'uhs', 'pu', 'nust', 'comsats', 'fast', 'uet-taxila', 'giki', 'ned' );
	$unis   = am_unis();
	foreach ( $order as $slug ) {
		if ( empty( $unis[ $slug ]['calculator_path'] ) ) {
			continue;
		}
		$label  = 'uhs' === $slug ? 'MDCAT' : (string) $unis[ $slug ]['short'];
		$pills .= 'uhs' === $slug
			? '<span class="am-pill am-pill--on" aria-current="true">' . esc_html( $label ) . '</span>'
			: '<a class="am-pill" href="' . esc_url( home_url( (string) $unis[ $slug ]['calculator_path'] ) ) . '">' . esc_html( $label ) . '</a>';
	}
	$pills .= '<a class="am-pill" href="' . esc_url( home_url( '/aggregate-calculator/' ) ) . '">All ' . (int) $n['calc'] . ' →</a>';

	$calc = function_exists( 'am_sc_calculator' ) ? am_sc_calculator( array( 'uni' => 'uhs', 'compact' => '1' ) ) : '';

	return '<section class="am-hero">'
		. '<div class="am-hero-text">'
		. '<p class="am-eyebrow">Admission season ' . esc_html( am_site( 'season_year' ) . '-' . substr( (string) ( (int) am_site( 'season_year' ) + 1 ), -2 ) ) . '</p>'
		. '<h1>' . esc_html( $h1 ) . '</h1>'
		. '<p class="am-hero-lead">Get your aggregate in seconds and, for universities that publish closing merits, see where you could get in.</p>'
		. ( function_exists( 'am_live_html' ) && '' !== ( $am_live = am_live_html( 'uhs' ) ) ? $am_live : am_home_next() )
		. '</div>'
		. '<div class="am-hero-tool"><p class="am-tool-title">Calculate your aggregate</p><nav class="am-pills" aria-label="Choose a university calculator">' . $pills . '</nav>' . $calc . '</div>'
		. '<div class="am-hero-meta"><ul class="am-stats">'
		. '<li><strong>' . (int) $n['calc'] . '</strong><span>calculators</span></li>'
		. '<li><strong>' . (int) $n['prog'] . '</strong><span>programs to compare</span></li>'
		. '<li><strong>' . (int) $n['rec'] . '</strong><span>official closing merits</span></li>'
		. '</ul>'
		. '<p class="am-hero-trust">Free · no sign-up · every formula and closing merit links to the official university notice · updated <time datetime="' . esc_attr( am_page_updated( $page ) ) . '">' . esc_html( gmdate( 'j F Y', (int) strtotime( am_page_updated( $page ) ) ) ) . '</time></p>'
		. '</div></section>';
}

/**
 * "Next official step" line in the hero (audit FE: the home page said nothing about the UHS list
 * dates). Server renders the next MBBS step from data/calendar.json seasons.uhs; am.js re-picks
 * it from data-am-steps by the visitor's date (the page cache can outlive a day) and adds the countdown.
 */
function am_home_next(): string {
	$season = (array) ( am_data( 'calendar' )['seasons']['uhs'] ?? array() );
	$steps  = array();
	foreach ( (array) ( $season['steps'] ?? array() ) as $st ) {
		// Steps for every applicant only: the disability medical board is for a few students.
		if ( empty( $st['guide'] ) && ! preg_match( '/classes/i', (string) $st['step'] ) ) {
			continue;
		}
		$base = array(
			't' => (string) $st['step'],
			'g' => ! empty( $st['guide'] ) ? home_url( (string) $st['guide'] ) : '',
		);
		// Every date key of the step: "MBBS", "BDS" (public), "BDS (private)", "BDS (other-province quota)".
		$bds = array();
		foreach ( $st as $k => $d ) {
			if ( ! is_string( $d ) || ! preg_match( '/^(MBBS|BDS)\b/', (string) $k, $m ) || ! preg_match( '/^\d{4}-\d{2}-\d{2}(\/\d{4}-\d{2}-\d{2})?$/', $d ) ) {
				continue;
			}
			$p = explode( '/', $d );
			if ( 'MBBS' === $m[1] ) {
				$steps[] = array( 's' => $p[0], 'e' => $p[1] ?? $p[0], 'w' => am_season_date( $d ), 't' => 'UHS MBBS: ' . $base['t'] ) + $base;
			} else {
				$bds[] = array( $p[0], $p[1] ?? $p[0], $d, preg_match( '/\((.+)\)/', (string) $k, $q ) ? $q[1] : 'public' );
			}
		}
		// One BDS line per step with the dates still ahead: the first date goes once it has passed.
		usort( $bds, fn( $a, $b ) => strcmp( $a[1], $b[1] ) );
		foreach ( array_keys( $bds ) as $i ) {
			$left = array_slice( $bds, $i );
			$last    = count( $left ) - 1;
			$steps[] = array(
				's' => $left[0][0],
				'e' => $left[0][1],
				'w' => implode( ', ', array_map( fn( $x, $j ) => ( $j < $last ? preg_replace( '/ \d{4}$/', '', am_season_date( $x[2] ) ) : am_season_date( $x[2] ) ) . ( count( $bds ) > 1 ? ' (' . $x[3] . ')' : '' ), $left, array_keys( $left ) ) ),
				't' => 'UHS BDS: ' . $base['t'],
				'm' => count( $left ) > 1 ? 1 : 0,
			) + $base;
		}
	}
	usort( $steps, fn( $a, $b ) => strcmp( $a['e'], $b['e'] ) ); // PHP 8 sorts are stable: schedule order on equal dates.
	$today = gmdate( 'Y-m-d', time() + 5 * HOUR_IN_SECONDS );
	$next  = null;
	foreach ( $steps as $st ) {
		if ( $st['e'] >= $today ) {
			$next = $st;
			break;
		}
	}
	if ( ! $next ) {
		return '';
	}
	$page = (string) ( $season['page'] ?? '' );
	// Same words as am.js, so the line keeps its height when the script refreshes it.
	$days = (int) round( ( strtotime( $next['s'] . ' UTC' ) - strtotime( $today . ' UTC' ) ) / DAY_IN_SECONDS );
	$many = ! empty( $next['m'] );
	$when = ( $many ? 'first date ' : '' ) . ( $days <= 0 ? ( $many ? 'today' : 'now' ) : ( 1 === $days ? 'tomorrow' : 'in ' . $days . ' days' ) );
	return '<p class="am-hero-next" data-am-steps="' . esc_attr( (string) wp_json_encode( $steps ) ) . '"' . ( $page ? ' data-am-all="' . esc_url( home_url( $page ) ) . '"' : '' ) . '><strong>Next:</strong> <span>' . esc_html( $next['t'] . ', ' . $next['w'] . ' (' . $when . ')' ) . '.'
		. ( $next['g'] ? ' <a href="' . esc_url( $next['g'] ) . '">What to do now</a>' : '' ) . '</span>'
		. ( $page ? ' <a href="' . esc_url( home_url( $page ) ) . '">All dates</a>' : '' ) . '</p>';
}

/** "What can I get with my aggregate?" box for all universities. */
function am_home_chances(): string {
	if ( ! am_find_page( '/predictor/' ) ) {
		return '';
	}
	$opts = '<option value="">Choose your university</option>';
	foreach ( am_unis() as $uni ) {
		if ( am_predict_rows( $uni ) ) {
			$opts .= '<option>' . esc_html( (string) $uni['short'] ) . '</option>';
		}
	}
	return '<section class="am-band am-chances"><div><h2>Already know your aggregate?</h2><p>Pick the university whose formula gave it and see every program there, marked Strong, Borderline or Unlikely against its newest official closing merit.</p></div>'
		. '<form action="' . esc_url( home_url( '/predictor/' ) ) . '" method="get" class="am-chances-form">'
		. '<div class="am-field"><label for="am-home-agg">Your aggregate (%)</label><input id="am-home-agg" name="agg" type="number" inputmode="decimal" min="1" max="100" step="any" required placeholder="e.g. 88.5"></div>'
		. '<div class="am-field"><label for="am-home-uni">University</label><select id="am-home-uni" name="uni" required>' . $opts . '</select></div>'
		. '<button type="submit" class="am-btn am-btn--primary">Check my chances</button></form></section>';
}

/** Highest official closing merit per university, newest year. */
function am_home_top(): string {
	$cards = '';
	foreach ( am_unis() as $uni ) {
		$year = am_uni_year( $uni );
		if ( ! $year || empty( $uni['meritlist_path'] ) ) {
			continue;
		}
		$cur = array_values( array_filter( am_default_rows( $uni ), fn( $r ) => (int) $r['year'] === $year ) );
		usort( $cur, fn( $a, $b ) => (float) $b['closing'] <=> (float) $a['closing'] );
		$top    = $cur[0];
		$now    = am_season_now( $uni );
		$cards .= '<a class="am-stat-card" href="' . esc_url( home_url( (string) $uni['meritlist_path'] ) . '#' . 'p-' . am_slug( $top['program'] . ' ' . ( $top['campus'] ?? '' ) . ' ' . ( $top['shift'] ?? '' ) ) ) . '">'
			. '<span class="am-stat-uni">' . esc_html( (string) $uni['short'] ) . ' · ' . esc_html( $year . ' ' . lcfirst( am_list_label( (string) ( $uni['defaults']['list'] ?? 'Final' ) ) ) ) . '</span>'
			. '<strong>' . esc_html( am_pct( $top['closing'] ) ) . '</strong>'
			. '<span>' . esc_html( (string) $top['program'] ) . '</span>'
			. '<small>' . esc_html( (string) ( $top['campus'] ?? '' ) ) . '</small>'
			. ( isset( $now[ $top['program'] . '|' . ( $top['campus'] ?? '' ) ] ) ? '<small>' . esc_html( $now[ $top['program'] . '|' . $top['campus'] ][1] . ' so far: ' . am_pct( $now[ $top['program'] . '|' . $top['campus'] ][0] ) ) . '</small>' : '' )
			. '<span class="am-stat-more">' . count( $cur ) . ' programs →</span></a>';
	}
	return $cards ? '<section><h2>Highest closing merit at each university</h2><div class="am-grid am-grid--4">' . $cards . '</div><p class="am-muted">Highest open-merit closing aggregate in the list named on each card (the newest final list each university has published). Each university has its own formula, so do not compare the cards with each other. Tap a card for the full table. <a href="' . esc_url( home_url( '/merit-list/' ) ) . '">All merit lists</a>.</p></section>' : '';
}

/** GSC audit 2026-12-01: one line of links to every Punjab government medical college page (crawl path). */
function am_home_colleges(): string {
	if ( ! function_exists( 'am_college_links_html' ) ) {
		return '';
	}
	$links = am_college_links_html( am_uni( 'uhs' ), '', false );
	return $links ? '<section><h2>Government medical college merit</h2>' . $links . '<p class="am-muted">Every UHS selection list, the MDCAT score needed and the closing position, college by college. Private colleges: <a href="' . esc_url( home_url( '/mdcat-merit-list/private/' ) ) . '">private MBBS merit list</a>.</p></section>' : '';
}

/** One card per university with a calculator. */
function am_home_unis(): string {
	$unis = am_unis();
	uasort( $unis, fn( $a, $b ) => array( array_search( $a['field'] ?? '', array_keys( AM_FIELDS ), true ), $a['short'] ?? '' ) <=> array( array_search( $b['field'] ?? '', array_keys( AM_FIELDS ), true ), $b['short'] ?? '' ) );
	$cards = '';
	foreach ( $unis as $uni ) {
		if ( empty( $uni['calculator_path'] ) || empty( $uni['formulas'] ) ) {
			continue;
		}
		$field  = (string) ( $uni['field'] ?? 'general' );
		$merit  = ! empty( $uni['meritlist_path'] ) && am_uni_year( $uni ) ? '<a class="am-card-link" href="' . esc_url( home_url( (string) $uni['meritlist_path'] ) ) . '">Merit list</a>' : '';
		$cards .= '<div class="am-card">'
			. '<div class="am-card-head"><span class="am-badge am-badge--' . esc_attr( $field ) . '" aria-hidden="true">' . esc_html( am_home_badge( $uni ) ) . '</span>'
			. '<div><h3>' . esc_html( 'uhs' === ( $uni['slug'] ?? '' ) ? 'MDCAT (UHS Punjab)' : (string) $uni['short'] ) . '</h3><small>' . esc_html( (string) ( AM_FIELDS[ $field ] ?? '' ) ) . '</small></div></div>'
			. '<p>' . esc_html( am_formula_summary( (array) $uni['formulas'][0] ) ) . '</p>'
			. '<div class="am-card-actions"><a class="am-btn am-btn--primary" href="' . esc_url( home_url( (string) $uni['calculator_path'] ) ) . '">Calculator</a>' . $merit . '</div>'
			. '</div>';
	}
	return '<section><h2>Pick your university</h2><div class="am-grid am-grid--3">' . $cards . '</div></section>';
}

/** How it works + guides. */
function am_home_steps(): string {
	$steps = array(
		array( 'Enter your marks', 'Matric, FSc (or Part-I) and your entry test. Not sure of a percentage? Use the <a href="' . esc_url( home_url( '/percentage-calculator/' ) ) . '">percentage calculator</a>.' ),
		array( 'Get your aggregate', 'Worked out with the university\'s own published weights, with the formula and its source shown.' ),
		array( 'Compare with closing merit', 'See where the newest official lists say you would have got in, then open the <a href="' . esc_url( home_url( '/predictor/' ) ) . '">merit predictor</a>.' ),
	);
	$li = '';
	foreach ( $steps as $i => $s ) {
		$li .= '<li><span class="am-step-n" aria-hidden="true">' . ( $i + 1 ) . '</span><div><h3>' . esc_html( $s[0] ) . '</h3><p>' . $s[1] . '</p></div></li>';
	}
	$guides = '';
	foreach ( array( '/uhs-mbbs-admission/', '/mdcat-passing-marks/', '/guides/mdcat-aggregate-formula/', '/guides/ecat-aggregate-formula/', '/guides/what-is-closing-merit/', '/guides/1st-2nd-final-merit-list/', '/merit-data-report-2026/' ) as $p ) {
		$g = am_find_page( $p );
		if ( $g ) {
			$guides .= '<a class="am-guide" href="' . esc_url( home_url( $p ) ) . '"><strong>' . esc_html( am_tokens( (string) ( $g['h1'] ?? $g['title'] ) ) ) . '</strong><span>' . esc_html( am_tokens( (string) ( $g['subtitle'] ?? $g['description'] ?? '' ) ) ) . '</span></a>';
		}
	}
	return '<section><h2>How it works</h2><ol class="am-steps">' . $li . '</ol></section>'
		. ( $guides ? '<section><h2>Guides</h2><div class="am-grid am-grid--2">' . $guides . '</div></section>' : '' );
}

/** Whole homepage main column. */
function am_home_html( array $page ): string {
	return am_home_hero( $page )
		. am_home_chances()
		. am_home_top()
		. am_home_colleges()
		. am_home_unis()
		. am_home_steps();
}
