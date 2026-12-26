<?php
/**
 * Private college pages (GSC audit 2026-11-12, item 6): one URL per private MBBS college that
 * people search for and that has official closing merits (UHS private lists, NUMS lists).
 * [am_pcollege uni="uhs" college="sahara"]  closing merit in every list (UHS) or by year (NUMS), BDS, rank, MDCAT needed.
 * [am_pcollege_links uni="uhs"]             one line of links to the private college pages of a university.
 * Data: `private_colleges` (campus => slug, short, path, bds_campus) in the university JSON; UHS
 * `private_trail` (lowest open-merit aggregate per college in every private list). Page text in
 * data/pages.json is written by scripts/college_pages.py from the same data.
 */

defined( 'ABSPATH' ) || exit;

/** Campus and meta for a private college slug, or [ '', [] ]. */
function am_pcollege_find( array $uni, string $slug ): array {
	// bds_colleges (GSC gap queries 2026-12-11): BDS-only colleges such as Margalla; their `program` is BDS (private).
	foreach ( (array) ( $uni['private_colleges'] ?? array() ) + (array) ( $uni['bds_colleges'] ?? array() ) as $campus => $c ) {
		if ( ( $c['slug'] ?? '' ) === $slug ) {
			return array( (string) $campus, (array) $c );
		}
	}
	return array( '', array() );
}

/** Newest open-merit row per campus of a program: the default list of the university (UHS Final/3rd, NUMS Latest published). */
function am_pcollege_newest( array $uni, string $program ): array {
	$out = array();
	foreach ( (array) ( $uni['merit'] ?? array() ) as $r ) {
		if ( ( $r['program'] ?? '' ) !== $program || 'Open merit' !== ( $r['category'] ?? '' ) || '1st' === ( $r['list'] ?? '' ) || '1st list' === ( $r['list'] ?? '' ) ) {
			continue;
		}
		$y = (int) $r['year'];
		$c = (string) $r['campus'];
		if ( ! isset( $out[ $c ] ) || $y > (int) $out[ $c ]['year'] ) {
			$out[ $c ] = $r;
		}
	}
	$top = $out ? max( array_map( fn( $r ) => (int) $r['year'], $out ) ) : 0;
	$out = array_filter( $out, fn( $r ) => (int) $r['year'] === $top );
	uasort( $out, fn( $a, $b ) => (float) $b['closing'] <=> (float) $a['closing'] );
	return $out;
}

/** Open-merit 1st selection list rows of the newest year that has one, by campus, highest first. */
function am_pcollege_first( array $uni, string $program ): array {
	$rows = array_filter(
		(array) ( $uni['merit'] ?? array() ),
		fn( $r ) => ( $r['program'] ?? '' ) === $program && 'Open merit' === ( $r['category'] ?? '' ) && in_array( $r['list'] ?? '', array( '1st', '1st list' ), true )
	);
	if ( ! $rows ) {
		return array();
	}
	$top = max( array_map( fn( $r ) => (int) $r['year'], $rows ) );
	$out = array();
	foreach ( $rows as $r ) {
		if ( (int) $r['year'] === $top ) {
			$out[ (string) $r['campus'] ] = $r;
		}
	}
	uasort( $out, fn( $a, $b ) => (float) $b['closing'] <=> (float) $a['closing'] );
	return $out;
}

/** Table of one campus: UHS = every list of the newest trail year, NUMS = by year. */
function am_pcollege_table( array $uni, string $campus, string $program, string $label ): string {
	$trail = array_values( array_filter( (array) ( $uni['private_trail'] ?? array() ), fn( $t ) => ( $t['campus'] ?? '' ) === $campus && ( $t['program'] ?? '' ) === $program ) );
	$rows  = '';
	$last  = null;
	if ( $trail ) {
		// One season only: the year of the newest final row (a new season starts with its 1st list
		// before its last list exists), else the newest trail year.
		$newest = am_pcollege_newest( $uni, $program );
		$y      = (int) ( $newest[ $campus ]['year'] ?? max( array_map( fn( $t ) => (int) $t['year'], $trail ) ) );
		$trail  = array_values( array_filter( $trail, fn( $t ) => (int) $t['year'] === $y ) );
		usort( $trail, fn( $a, $b ) => (int) $a['list_no'] <=> (int) $b['list_no'] );
		foreach ( $trail as $t ) {
			$cur   = round( (float) $t['closing'], 2 );
			$chg   = null === $last ? '' : number_format( $cur - $last, 2 );
			$rows .= '<tr><th scope="row">' . esc_html( am_ordinal( (int) $t['list_no'] ) . ( end( $trail ) === $t ? ' (last)' : '' ) ) . '</th><td>' . esc_html( am_pct( $t['closing'] ) ) . '</td><td>' . esc_html( '-0.00' === $chg ? '0.00' : $chg ) . '</td><td>' . am_source_link( (string) $t['source_url'] ) . '</td></tr>';
			$last  = $cur;
		}
		return '<div class="am-table-wrap"><table class="am-table"><caption>' . esc_html( $label . ': open-merit closing aggregate in each ' . $y . ' UHS ' . $program . ' selection list' ) . '</caption>'
			. '<thead><tr><th scope="col">List</th><th scope="col">Closing merit</th><th scope="col">Change</th><th scope="col">Source</th></tr></thead><tbody>' . $rows . '</tbody></table></div>';
	}
	$byyear = array();
	foreach ( (array) ( $uni['merit'] ?? array() ) as $r ) {
		if ( ( $r['campus'] ?? '' ) === $campus && ( $r['program'] ?? '' ) === $program && 'Open merit' === ( $r['category'] ?? '' ) ) {
			// The newest list of a session wins over its 1st list (NUMS 2026-27 has both).
			$old = $byyear[ (int) $r['year'] ] ?? null;
			if ( null === $old || in_array( $old['list'] ?? '', array( '1st', '1st list' ), true ) ) {
				$byyear[ (int) $r['year'] ] = $r;
			}
		}
	}
	ksort( $byyear );
	foreach ( $byyear as $y => $r ) {
		$cur   = round( (float) $r['closing'], 2 );
		$chg   = null === $last ? '' : ( ( $cur - $last >= 0 ? '+' : '' ) . number_format( $cur - $last, 2 ) );
		$rows  = '<tr><th scope="row">' . esc_html( $y . '-' . substr( (string) ( $y + 1 ), 2 ) ) . '</th><td>' . esc_html( am_pct( $r['closing'] ) ) . '</td><td>' . esc_html( $chg ) . '</td><td>' . esc_html( ucfirst( (string) ( $r['note'] ?? $r['list'] ) ) ) . '</td><td>' . am_source_link( (string) $r['source_url'], (string) ( $r['archive_url'] ?? '' ) ) . '</td></tr>' . $rows;
		$last  = $cur;
	}
	return $rows ? '<div class="am-table-wrap"><table class="am-table"><caption>' . esc_html( $label . ': ' . $program . ' open-merit closing aggregate by session (' . ( $uni['short'] ?? '' ) . ')' ) . '</caption>'
		. '<thead><tr><th scope="col">Session</th><th scope="col">Closing merit</th><th scope="col">Change</th><th scope="col">List</th><th scope="col">Source</th></tr></thead><tbody>' . $rows . '</tbody></table></div>' : '';
}

/** Short name with a link when the campus has a page. */
function am_pcollege_name( array $uni, string $campus ): string {
	$m = (array) ( $uni['private_colleges'][ $campus ] ?? array() );
	$t = esc_html( (string) ( $m['short'] ?? $campus ) );
	return ! empty( $m['path'] ) && am_find_page( (string) $m['path'] ) ? '<a href="' . esc_url( home_url( (string) $m['path'] ) ) . '">' . $t . '</a>' : $t;
}

function am_sc_pcollege( $atts ): string {
	$atts = shortcode_atts( array( 'uni' => '', 'college' => '' ), (array) $atts, 'am_pcollege' );
	$uni  = am_uni( am_uni_attr( $atts ) );
	list( $campus, $meta ) = am_pcollege_find( $uni, sanitize_key( (string) $atts['college'] ) );
	$prog = (string) ( $meta['program'] ?? 'MBBS (private)' );
	$pw   = str_starts_with( $prog, 'BDS' ) ? 'BDS' : 'MBBS';
	$all  = am_pcollege_newest( $uni, $prog );
	if ( '' === $campus || empty( $all[ $campus ] ) ) {
		return am_stub( 'am_pcollege', $atts );
	}
	$short = (string) ( $meta['short'] ?? $campus );
	$row   = $all[ $campus ];
	$year  = (int) $row['year'];
	$us    = (string) ( $uni['short'] ?? '' );
	$html  = '';

	// 1. Closing merit in every list (UHS) or by session (NUMS).
	$html .= '<h2>' . esc_html( $short . ' ' . $pw . ' closing merit' ) . '</h2>' . am_pcollege_table( $uni, $campus, $prog, $short );
	if ( ! empty( $uni['private_trail'] ) ) {
		$html .= '<p>Each figure is the lowest open-merit ' . esc_html( $pw ) . ' aggregate placed at ' . esc_html( $short ) . ' in that ' . esc_html( $us ) . ' private-sector selection list. Merit falls from list to list as students take seats elsewhere, so the last list is the one to compare with.</p>';
	} else {
		$html .= '<p>Each figure is the lowest aggregate in the newest ' . esc_html( $us ) . ' selection list for ' . esc_html( $short ) . '. ' . esc_html( $us ) . ' does not say a list is the last one, so a later list could have closed a little lower.</p>';
	}

	$html .= am_college_new_first( $uni, $campus, $prog, $year, $short, 'private-sector ' );

	// 2. Closing position (UHS Final Order of Merit, private sector).
	if ( is_numeric( $row['position'] ?? null ) ) {
		$html .= '<p>Closing merit position ' . esc_html( (string) $year ) . ': the last open-merit seat at ' . esc_html( $short ) . ' went to merit number <strong>' . esc_html( number_format( (int) $row['position'] ) ) . '</strong> in the UHS private-sector Final Order of Merit. If your number in the next private merit list is smaller, you were ahead of that student. Source: ' . am_source_link( (string) ( $row['position_source_url'] ?? '' ) ) . '.</p>';
	}

	// 3. BDS at the same college.
	if ( ! empty( $meta['bds_campus'] ) ) {
		$t = am_pcollege_table( $uni, (string) $meta['bds_campus'], 'BDS (private)', (string) $meta['bds_campus'] );
		if ( $t ) {
			$html .= '<h2>' . esc_html( $short . ' BDS closing merit' ) . '</h2><p>The dental section admits on its own merit list (' . esc_html( (string) $meta['bds_campus'] ) . ').</p>' . $t;
		}
	}

	// About the college (AdSense review 2026-12-10): hand-written, sourced (data/college_profiles.json).
	$html .= am_college_about_html( $uni, (string) ( $meta['slug'] ?? '' ), $campus, $short, $prog );

	// 4. Rank among the university's private colleges.
	$names = array_keys( $all );
	$pos   = (int) array_search( $campus, $names, true );
	$n     = count( $names );
	$near  = array();
	if ( $pos > 0 ) {
		$near[] = am_pcollege_name( $uni, $names[ $pos - 1 ] ) . ' (' . esc_html( am_pct( $all[ $names[ $pos - 1 ] ]['closing'] ) ) . ') above it';
	}
	if ( $pos < $n - 1 ) {
		$near[] = am_pcollege_name( $uni, $names[ $pos + 1 ] ) . ' (' . esc_html( am_pct( $all[ $names[ $pos + 1 ] ]['closing'] ) ) . ') below it';
	}
	$list  = ! empty( $uni['private_trail'] ) ? ( 'BDS' === $pw ? 'latest' : 'final' ) : 'newest';
	$html .= '<h2>Where ' . esc_html( $short ) . ' ranks</h2><p>In the ' . esc_html( $list . ' ' . $year ) . ' list, ' . esc_html( $short ) . ' had the ' . esc_html( 0 === $pos ? 'highest' : ( $n - 1 === $pos ? 'lowest' : am_ordinal( $pos + 1 ) . ' highest' ) ) . ' open-merit closing merit of the ' . $n . ' private ' . esc_html( 'BDS' === $pw ? 'dental' : 'MBBS' ) . ' colleges admitting through ' . esc_html( $us ) . ( $near ? ', with ' . implode( ' and ', $near ) : '' ) . '.</p>';
	$pub = 'MBBS' === $pw ? am_college_finals( $uni ) : array();
	if ( 'BDS' === $pw ) {
		$html .= '<p>Every Punjab dental college, public and private, is on the <a href="' . esc_url( home_url( '/mdcat-merit-list/bds/' ) ) . '">BDS merit list</a>, lowest merit first.</p>';
	}
	if ( $pub ) {
		$py  = array_key_first( $pub );
		$low = min( array_map( fn( $r ) => (float) $r['closing'], $pub[ $py ] ) );
		$html .= '<p>For comparison, the lowest Punjab public MBBS college closed at ' . esc_html( am_pct( $low ) ) . ' in the final ' . esc_html( (string) $py ) . ' list, ' . esc_html( number_format( round( $low, 2 ) - round( (float) $row['closing'], 2 ), 2 ) ) . ' points above ' . esc_html( $short ) . '. All colleges are on the <a href="' . esc_url( home_url( '/mdcat-merit-list/' ) ) . '">MDCAT merit list</a>.</p>';
	}

	// 5. MDCAT needed (the university's own formula: UHS = PM&DC MDCAT out of 180, NUMS = NUMS MDCAT out of 200).
	$f     = ! empty( $uni['formulas'] ) ? $uni : am_uni( 'uhs' );
	$mpart = array();
	foreach ( (array) ( $f['formulas'][0]['parts'] ?? array() ) as $p ) {
		if ( 'mdcat' === ( $p['key'] ?? '' ) ) {
			$mpart = $p;
		}
	}
	$mtot  = (int) ( $mpart['total'] ?? 180 );
	$test  = (string) ( $mpart['label'] ?? 'MDCAT' );
	$calc  = (string) ( $f['calculator_path'] ?? '/mdcat-aggregate-calculator/' );
	$floor = (int) ceil( ( 'BDS' === $pw ? 0.50 : 0.55 ) * $mtot - 1e-9 ); // MBBS pass mark 55%, BDS 50% (Punjab admission policy 2026-27, para 3; PM&DC; NUMS 2026-27 notice)
	$rows  = '';
	$low   = false;
	foreach ( array( 900, 1000, 1050 ) as $m ) {
		$need  = am_college_mdcat_needed( $f, (float) $row['closing'], (float) $m );
		$txt   = $need ? 'about ' . $need . ' / ' . $mtot : 'not reachable';
		if ( $need && $need < $floor ) {
			$txt = $floor . ' / ' . $mtot . ' (pass mark; ' . $need . ' reaches the aggregate)';
			$low = true;
		}
		$rows .= '<tr><th scope="row">' . esc_html( $m . ' / 1100' ) . '</th><td>' . esc_html( $txt ) . '</td></tr>';
	}
	$html .= '<h2>' . esc_html( $test . ' marks needed for ' . $short ) . '</h2><p>The ' . esc_html( $test ) . ' score that would have reached ' . esc_html( am_pct( $row['closing'] ) ) . ' (the ' . esc_html( $list . ' ' . $year ) . ' closing merit) with the ' . esc_html( $us ) . ' formula (50% ' . esc_html( $test ) . ', 40% FSc, 10% Matric), for the same marks in FSc and Matric:</p>'
		. '<div class="am-table-wrap"><table class="am-table"><caption>' . esc_html( $test . ' score needed for ' . $short . ' at its ' . $year . ' closing merit' ) . '</caption><thead><tr><th scope="col">FSc and Matric</th><th scope="col">' . esc_html( $test ) . ' needed</th></tr></thead><tbody>' . $rows . '</tbody></table></div>'
		. ( $low ? '<p>Below the closing merit, the real limit is the ' . esc_html( $test ) . ' pass mark: at least ' . ( 'BDS' === $pw ? '50' : '55' ) . '% (' . $floor . '/' . $mtot . ') for ' . esc_html( $pw ) . ', whatever the aggregate (<a href="' . esc_url( home_url( '/mdcat-passing-marks/' ) ) . '">MDCAT passing marks</a>).</p>' : '' )
		. '<p>Merit changes every year, so treat this as a guide. Work out your own aggregate with the <a href="' . esc_url( home_url( $calc ) ) . '">' . esc_html( 'nums' === ( $uni['slug'] ?? '' ) ? 'NUMS aggregate calculator' : 'MDCAT aggregate calculator' ) . '</a>. Private colleges set their own fee; check the college and the ' . esc_html( $us ) . ' admission notice for the current session.</p>';

	// 6. Neighbouring private college pages (AdSense review 2026-12-10: 3 above and 3 below by
	// closing merit instead of every college; the hubs link all of them).
	$links = am_pcollege_links_html( $uni, $campus );
	if ( $links ) {
		$html .= '<h2>' . ( 'BDS' === $pw ? 'Private medical college pages' : 'Private colleges with a similar merit' ) . '</h2>' . $links;
	}
	return $html;
}

/** One line of links to the private college pages of a university (current campus left out). */
function am_pcollege_links_html( array $uni, string $current = '' ): string {
	$links = array();
	$keys  = array_values( array_filter( array_keys( am_pcollege_newest( $uni, 'MBBS (private)' ) ), fn( $c ) => $c === $current || ( ! empty( $uni['private_colleges'][ $c ]['path'] ) && am_find_page( (string) $uni['private_colleges'][ $c ]['path'] ) ) ) );
	if ( '' !== $current && function_exists( 'am_near_keys' ) ) {
		$keys = am_near_keys( $keys, $current );
	}
	foreach ( $keys as $campus ) {
		$m = (array) ( $uni['private_colleges'][ $campus ] ?? array() );
		if ( $campus !== $current && ! empty( $m['path'] ) && am_find_page( (string) $m['path'] ) ) {
			$links[] = '<a href="' . esc_url( home_url( (string) $m['path'] ) ) . '">' . esc_html( (string) ( $m['short'] ?? $campus ) ) . '</a>';
		}
	}
	$hub = (string) ( $uni['meritlist_path'] ?? '' );
	if ( 'uhs' === ( $uni['slug'] ?? '' ) ) {
		$hub = '/mdcat-merit-list/private/';
	}
	if ( $links && '' !== $current && $hub && am_find_page( $hub ) ) {
		$links[] = '<a href="' . esc_url( home_url( $hub ) ) . '">' . esc_html( 'All ' . ( $uni['short'] ?? '' ) . ' private colleges' ) . '</a>';
	}
	if ( $links && '' !== $current && 'uhs' === ( $uni['slug'] ?? '' ) && am_find_page( '/mdcat-merit-list/' ) ) {
		$links[] = '<a href="' . esc_url( home_url( '/mdcat-merit-list/' ) ) . '">Public MBBS colleges</a>';
	}
	return $links ? '<p class="am-links">' . implode( ' · ', $links ) . '</p>' : '';
}

function am_sc_pcollege_links( $atts ): string {
	$atts = shortcode_atts( array( 'uni' => '' ), (array) $atts, 'am_pcollege_links' );
	return am_pcollege_links_html( am_uni( am_uni_attr( $atts ) ) );
}

/**
 * [am_newest_list uni="uhs" program="MBBS (private)"] (GSC audit 2026-12-06): one sentence with the
 * highest and lowest open-merit closing of the newest list of the newest `private_trail` /
 * `list_trail` season, with its source. Follows the data, so a new list needs no text edit.
 */
function am_sc_newest_list( $atts ): string {
	$atts    = shortcode_atts( array( 'uni' => '', 'program' => 'MBBS (private)', 'table' => '' ), (array) $atts, 'am_newest_list' );
	$uni     = am_uni( am_uni_attr( $atts ) );
	$program = (string) $atts['program'];
	$rows    = array_values( array_filter( array_merge( (array) ( $uni['list_trail'] ?? array() ), (array) ( $uni['private_trail'] ?? array() ) ), fn( $t ) => is_array( $t ) && ( $t['program'] ?? '' ) === $program && is_numeric( $t['closing'] ?? null ) ) );
	if ( ! $rows ) {
		return '';
	}
	$year = max( array_map( fn( $t ) => (int) $t['year'], $rows ) );
	$rows = array_values( array_filter( $rows, fn( $t ) => (int) $t['year'] === $year ) );
	$no   = max( array_map( fn( $t ) => (int) $t['list_no'], $rows ) );
	$rows = array_values( array_filter( $rows, fn( $t ) => (int) $t['list_no'] === $no ) );
	usort( $rows, fn( $a, $b ) => $b['closing'] <=> $a['closing'] );
	$names = (array) ( $uni['private_colleges'] ?? array() ) + (array) ( $uni['colleges'] ?? array() );
	$name  = fn( $t ) => (string) ( $names[ $t['campus'] ]['short'] ?? $t['campus'] );
	$hi    = $rows[0];
	$lo    = $rows[ count( $rows ) - 1 ];
	$sess  = $year . '-' . substr( (string) ( $year + 1 ), 2 );
	return '<p><strong>Newest: ' . esc_html( $sess . ' ' . am_ordinal( $no ) ) . ' list.</strong> In the ' . esc_html( am_ordinal( $no ) ) . ' UHS ' . esc_html( str_replace( array( 'MBBS (private)', 'MBBS (public)' ), array( 'private MBBS', 'public MBBS' ), $program ) ) . ' selection list of ' . esc_html( $sess ) . ' (open merit), '
		. esc_html( $name( $hi ) ) . ' closed highest at <strong>' . esc_html( am_pct( $hi['closing'] ) ) . '</strong> and ' . esc_html( $name( $lo ) ) . ' lowest at <strong>' . esc_html( am_pct( $lo['closing'] ) ) . '</strong>, across '
		. esc_html( (string) count( $rows ) ) . ' colleges. Each college page below has every list. Source: ' . am_source_link( (string) $hi['source_url'] ) . '.</p>'
		. ( 'low' === $atts['table'] ? am_newest_low_table( $uni, $rows, $sess, $no ) : '' );
}

/**
 * table="low" (GSC gap queries 2026-12-11: "lowest merit private medical college", city searches):
 * the same newest list, lowest closing first, with the city, then the lowest college in each city.
 */
function am_newest_low_table( array $uni, array $rows, string $sess, int $no ): string {
	$rows  = array_reverse( $rows );
	// City: text after the last comma without notes in brackets; names with no comma end with the city (Queens Medical College Kasur).
	$city  = function ( $t ) {
		$c = trim( (string) preg_replace( '/\s*\([^)]*\)/', '', (string) $t['campus'] ) );
		$p = strrpos( $c, ',' );
		return false === $p ? (string) preg_replace( '/^.*\s/', '', $c ) : trim( substr( $c, $p + 1 ) );
	};
	$body  = '';
	$cities = array();
	foreach ( $rows as $i => $t ) {
		$c     = $city( $t );
		$body .= '<tr><td>' . ( $i + 1 ) . '</td><th scope="row">' . am_pcollege_name( $uni, (string) $t['campus'] ) . '</th><td>' . esc_html( $c ) . '</td><td>' . esc_html( am_pct( $t['closing'] ) ) . '</td></tr>';
		$cities[ $c ] ??= array( 0, $t );
		++$cities[ $c ][0];
	}
	uasort( $cities, fn( $a, $b ) => $b[0] <=> $a[0] );
	$by = array();
	foreach ( $cities as $c => $v ) {
		$by[] = '<strong>' . esc_html( $c ) . '</strong> ' . esc_html( $v[0] . ( 1 === $v[0] ? ' college' : ' colleges' ) . ', lowest ' . am_pct( $v[1]['closing'] ) );
	}
	return '<div class="am-table-wrap"><table class="am-table"><caption>' . esc_html( 'Private MBBS colleges by closing merit, lowest first: ' . am_ordinal( $no ) . ' UHS list ' . $sess . ' (open merit)' ) . '</caption>'
		. '<thead><tr><th scope="col">#</th><th scope="col">College</th><th scope="col">City</th><th scope="col">Closing merit</th></tr></thead><tbody>' . $body . '</tbody></table></div>'
		. '<p>By city: ' . implode( '; ', $by ) . '.</p>';
}

/** Page path of a college for a BDS campus name (BDS-only college, or the dental section of a private MBBS college). */
function am_bds_page( array $uni, string $campus ): string {
	foreach ( (array) ( $uni['bds_colleges'] ?? array() ) + (array) ( $uni['private_colleges'] ?? array() ) as $c => $m ) {
		if ( ( $c === $campus || ( $m['bds_campus'] ?? '' ) === $campus ) && ! empty( $m['path'] ) && am_find_page( (string) $m['path'] ) ) {
			return (string) $m['path'];
		}
	}
	return '';
}

/**
 * [am_bds_low] (GSC gap queries 2026-12-11: "lowest merit dental college", "bds merit list"): every
 * BDS college, UHS public + private and NUMS, newest closing merit, lowest first.
 */
function am_sc_bds_low( $atts ): string {
	$rows = array();
	foreach ( array( array( 'uhs', 'BDS (public)', 'Public (UHS)' ), array( 'uhs', 'BDS (private)', 'Private (UHS)' ), array( 'nums', 'BDS (private)', 'Private (NUMS)' ) ) as $g ) {
		$uni = am_uni( $g[0] );
		foreach ( am_pcollege_newest( $uni, $g[1] ) as $campus => $r ) {
			$rows[] = array( $uni, (string) $campus, $r, $g[2] );
		}
	}
	if ( ! $rows ) {
		return am_stub( 'am_bds_low', (array) $atts );
	}
	usort( $rows, fn( $a, $b ) => (float) $a[2]['closing'] <=> (float) $b[2]['closing'] );
	$body = '';
	foreach ( $rows as $i => $x ) {
		list( $uni, $campus, $r, $sector ) = $x;
		$path  = am_bds_page( $uni, $campus );
		$name  = $path ? '<a href="' . esc_url( home_url( $path ) ) . '">' . esc_html( $campus ) . '</a>' : esc_html( $campus );
		$sess  = (int) $r['year'] . '-' . substr( (string) ( (int) $r['year'] + 1 ), 2 );
		$list  = 'Latest published' === ( $r['list'] ?? '' ) ? 'newest' : (string) $r['list'];
		$body .= '<tr><td>' . ( $i + 1 ) . '</td><th scope="row">' . $name . '</th><td>' . esc_html( am_pct( $r['closing'] ) ) . '</td><td>' . esc_html( $sector ) . '</td><td>' . esc_html( $sess . ', ' . $list . ' list' ) . '</td><td>' . am_source_link( (string) $r['source_url'], (string) ( $r['archive_url'] ?? '' ) ) . '</td></tr>';
	}
	return '<div class="am-table-wrap"><table class="am-table"><caption>All BDS colleges by newest closing merit, lowest first (open merit; UHS public final list, UHS private latest list, NUMS newest list)</caption>'
		. '<thead><tr><th scope="col">#</th><th scope="col">College</th><th scope="col">Closing merit</th><th scope="col">Sector</th><th scope="col">List</th><th scope="col">Source</th></tr></thead><tbody>' . $body . '</tbody></table></div>';
}

add_action(
	'init',
	function () {
		add_shortcode( 'am_pcollege', 'am_sc_pcollege' );
		add_shortcode( 'am_pcollege_links', 'am_sc_pcollege_links' );
		add_shortcode( 'am_newest_list', 'am_sc_newest_list' );
		add_shortcode( 'am_bds_low', 'am_sc_bds_low' );
	}
);

// ------------------------------------------------------------------ [am_mdcat_needed]
/**
 * GSC audit 2026-11-12 guide "MDCAT marks needed": MDCAT score that reached the highest and the
 * lowest closing merit of each UHS sector (newest last list), for FSc and Matric at 900/1000/1050,
 * with the MDCAT pass mark (55% MBBS, 50% BDS) as the floor.
 */
function am_sc_mdcat_needed( $atts ): string {
	$atts  = shortcode_atts( array( 'uni' => 'uhs', 'list' => '' ), (array) $atts, 'am_mdcat_needed' );
	$uni   = am_uni( am_uni_attr( $atts ) );
	$first = 'first' === $atts['list'];
	$new   = 'newest' === $atts['list']; // newest list of the running season, from list_trail / private_trail
	$marks = array( 900, 1000, 1050 );
	$rows  = '';
	$year  = 0;
	foreach ( array( 'MBBS (public)' => 55, 'BDS (public)' => 50, 'MBBS (private)' => 55, 'BDS (private)' => 50 ) as $prog => $min ) {
		$all = $new ? am_trail_newest_rows( $uni, $prog ) : ( $first ? am_pcollege_first( $uni, $prog ) : am_pcollege_newest( $uni, $prog ) );
		if ( ! $all ) {
			continue;
		}
		$floor = (int) ceil( $min / 100 * 180 - 1e-9 );
		$ends  = array( 'Highest' => array_key_first( $all ), 'Lowest' => array_key_last( $all ) );
		foreach ( $ends as $which => $campus ) {
			$r     = $all[ $campus ];
			$year  = max( $year, (int) $r['year'] );
			$cells = '';
			foreach ( $marks as $m ) {
				$need   = am_college_mdcat_needed( $uni, (float) $r['closing'], (float) $m );
				$cells .= '<td>' . esc_html( ! $need ? 'not reachable' : ( $need < $floor ? $floor . ' (pass mark)' : (string) $need ) ) . '</td>';
			}
			$rows .= '<tr><th scope="row">' . esc_html( $prog . ', ' . strtolower( $which ) . ( $new ? ', ' . am_ordinal( (int) $r['list_no'] ) . ' list' : '' ) ) . '<small>' . esc_html( $campus . ', ' . am_pct( $r['closing'] ) ) . '</small></th>' . $cells . '</tr>';
		}
	}
	if ( '' === $rows ) {
		return am_stub( 'am_mdcat_needed', $atts );
	}
	$head = '';
	foreach ( $marks as $m ) {
		$head .= '<th scope="col">' . esc_html( 'FSc and Matric ' . $m . '/1100' ) . '</th>';
	}
	$cap = $new
		? 'MDCAT score out of 180 that reached the newest ' . $year . '-' . substr( (string) ( $year + 1 ), 2 ) . ' selection list closing merit (UHS Punjab, open merit)'
		: ( $first
		? 'MDCAT score out of 180 that reached the ' . $year . ' 1st selection list closing merit (UHS Punjab, open merit)'
		: 'MDCAT score out of 180 that reached the ' . $year . ' closing merit (UHS Punjab, open merit, last list of each sector)' );
	return '<div class="am-table-wrap"><table class="am-table"><caption>' . esc_html( $cap ) . '</caption><thead><tr><th scope="col">Sector and college</th>' . $head . '</tr></thead><tbody>' . $rows . '</tbody></table></div>';
}

/** Open-merit rows of the newest list of the newest trail season of a program, by campus, highest first. */
function am_trail_newest_rows( array $uni, string $program ): array {
	$out  = array();
	$best = array( 0, 0 );
	foreach ( array_merge( (array) ( $uni['list_trail'] ?? array() ), (array) ( $uni['private_trail'] ?? array() ) ) as $t ) {
		if ( ! is_array( $t ) || ( $t['program'] ?? '' ) !== $program || ! is_numeric( $t['closing'] ?? null ) ) {
			continue;
		}
		$k = array( (int) $t['year'], (int) $t['list_no'] );
		if ( ( $k <=> $best ) > 0 ) {
			$best = $k;
			$out  = array();
		}
		if ( $k === $best ) {
			$out[ (string) $t['campus'] ] = $t;
		}
	}
	// A program whose running season has no list yet (BDS until January) is left out, not mixed in from last year.
	$season = max( array( 0, ...array_map( fn( $t ) => (int) ( $t['year'] ?? 0 ), (array) ( $uni['list_trail'] ?? array() ) ) ) );
	if ( $best[0] < $season ) {
		return array();
	}
	uasort( $out, fn( $a, $b ) => $b['closing'] <=> $a['closing'] );
	return $out;
}
add_action( 'init', fn() => add_shortcode( 'am_mdcat_needed', 'am_sc_mdcat_needed' ) );
