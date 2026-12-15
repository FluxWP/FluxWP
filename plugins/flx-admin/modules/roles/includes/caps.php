<?php
/**
 * Roller ve yetki kataloğu.
 *
 * Roller: flx_yonetici (Müdür), flx_idareci (İdareci), flx_mesul (Faaliyet Mesulü), flx_muhasebe (Muhasebe),
 * flx_personel (Personel) ve flx_is_ortagi (İş Ortağı; 1.9.0). Kurulumda bir kez varsayılan yetkilerle eklenir;
 * sonra yetkiler Kullanıcılar › Roller ve erişim sayfasından değiştirilir (gerçek WordPress yetkisi, add_cap/remove_cap).
 *
 * Yetkileri uygulayan paketin kendisidir. Flux Roles yalnız rolü ve yetki adını verir; yeni yetkiler
 * (flxs_own_ref, flxs_dashboard, flxb_view_own, flxb_dashboard) ilgili paket `flx_role_caps_supported`
 * filtresine adını ekleyene kadar sayfada "güncelleme bekleniyor" olarak görünür. Sözleşme: API.md.
 */

defined( 'ABSPATH' ) || exit;

const FLXR_ROLE_STAFF   = 'flx_personel';
const FLXR_ROLE_MANAGER = 'flx_idareci';
const FLXR_ROLE_ADMIN   = 'flx_yonetici';
const FLXR_ROLE_LEAD    = 'flx_mesul';
const FLXR_ROLE_ACCOUNT = 'flx_muhasebe';
const FLXR_ROLE_PARTNER = 'flx_is_ortagi';
const FLXR_CAP_REF      = 'flx_referans';

/** Hazır roller (öncelik sırasıyla: yetkisi en geniş olan önce). */
function flxr_builtin_roles( bool $translate = true ) {
	return array(
		FLXR_ROLE_ADMIN   => array(
			'name'  => 'Director',
			'label' => $translate ? __( 'Director', 'flx-roles' ) : 'Director',
			'desc'  => $translate ? __( 'Has every permission on this page: all donations, certificate and task management, reports. Unlike the WordPress administrator, can\'t install plugins or change site settings.', 'flx-roles' ) : '',
		),
		FLXR_ROLE_MANAGER => array(
			'name'  => 'Manager',
			'label' => $translate ? __( 'Manager', 'flx-roles' ) : 'Manager',
			'desc'  => $translate ? __( 'Everything Staff can do, plus the donation and certificate dashboards (overall totals) and reports, and sets report schedules.', 'flx-roles' ) : '',
		),
		FLXR_ROLE_LEAD    => array(
			'name'  => 'Activity Lead',
			'label' => $translate ? __( 'Activity Lead', 'flx-roles' ) : 'Activity Lead',
			'desc'  => $translate ? __( 'Runs the donation process (Qurban etc.): everything Staff can do, plus the process board (approve, send to the service location, files), the donation dashboard and overall reports; in the WhatsApp assistant can cancel or hand over records of their organization.', 'flx-roles' ) : '',
		),
		FLXR_ROLE_ACCOUNT => array(
			'name'  => 'Accounting',
			'label' => $translate ? __( 'Accounting', 'flx-roles' ) : 'Accounting',
			'desc'  => $translate ? __( 'Everything Staff can do, plus follows the money: sees all donations and donors, the donation dashboard and overall reports.', 'flx-roles' ) : '',
		),
		FLXR_ROLE_STAFF   => array(
			'name'  => 'Staff',
			'label' => $translate ? __( 'Staff', 'flx-roles' ) : 'Staff',
			'desc'  => $translate ? __( 'Regular user in Tasks, creates certificates, opens donations on behalf of others, sees the donations, donors and certificates they referred.', 'flx-roles' ) : '',
		),
		FLXR_ROLE_PARTNER => array(
			'name'  => 'Business Partner',
			'label' => $translate ? __( 'Business Partner', 'flx-roles' ) : 'Business Partner',
			'desc'  => $translate ? __( 'The authorized person of a partner organization or a service location (Donations › Partners). Everything Staff can do: opens donations with themselves as referrer and sees their own records; set their organization on the Users screen.', 'flx-roles' ) : '',
		),
	);
}

/** Names older versions stored in the database (Turkish). */
function flxr_legacy_role_names() {
	return array(
		FLXR_ROLE_ADMIN   => 'Yönetici',
		FLXR_ROLE_MANAGER => 'İdareci',
		FLXR_ROLE_STAFF   => 'Personel',
	);
}

/** Panelden eklenen roller: option flxr_custom_roles { anahtar: ad }. */
function flxr_custom_roles( bool $translate = true ) {
	$out = array();
	foreach ( (array) get_option( 'flxr_custom_roles', array() ) as $key => $name ) {
		$out[ sanitize_key( $key ) ] = array(
			'name'   => (string) $name,
			'label'  => (string) $name,
			'desc'   => $translate ? __( 'Role added from the panel.', 'flx-roles' ) : '',
			'custom' => true,
		);
	}
	return $out;
}

/** Flux Roles'ın yönettiği tüm roller (hazır + panelden eklenen). Filtre: flxr_roles. */
function flxr_roles( bool $translate = true ) {
	return (array) apply_filters( 'flxr_roles', array_merge( flxr_builtin_roles( $translate ), flxr_custom_roles( $translate ) ) );
}

/** Panelden yeni rol ekler; yalnız "panele girer" yetkisiyle başlar. Dönüş: rol anahtarı ya da WP_Error. */
function flxr_add_custom_role( $name ) {
	$name = trim( wp_strip_all_tags( (string) $name ) );
	if ( '' === $name || mb_strlen( $name ) > 40 ) {
		return new WP_Error( 'flxr_name', __( 'Role name must be 1-40 characters.', 'flx-roles' ) );
	}
	$base = 'flx_' . sanitize_title( remove_accents( str_replace( array( 'ı', 'İ' ), array( 'i', 'I' ), $name ) ) );
	$key  = substr( str_replace( '-', '_', $base ), 0, 40 );
	if ( 'flx_' === $key ) {
		$key = 'flx_rol';
	}
	$try = $key;
	for ( $i = 2; get_role( $try ); $i++ ) {
		$try = $key . '_' . $i;
	}
	add_role( $try, $name, array( 'read' => true, FLXR_APP_CAP => true ) );
	$all          = (array) get_option( 'flxr_custom_roles', array() );
	$all[ $try ]  = $name;
	update_option( 'flxr_custom_roles', $all, false );
	return $try;
}

/** Panelden eklenen rolü siler; kişileri varsayılan role geçer. */
function flxr_delete_custom_role( $key ) {
	$all = (array) get_option( 'flxr_custom_roles', array() );
	if ( ! isset( $all[ $key ] ) ) {
		return false;
	}
	foreach ( get_users( array( 'role' => $key, 'flxr_any_status' => true ) ) as $u ) {
		$u->remove_role( $key );
		if ( ! $u->roles ) {
			$u->add_role( (string) get_option( 'default_role', 'subscriber' ) );
		}
	}
	remove_role( $key );
	unset( $all[ $key ] );
	update_option( 'flxr_custom_roles', $all, false );
	return true;
}

/**
 * Yetki kataloğu: paket grupları.
 * active: paket kurulu mu. new: bu sürümde tanımlanan, paketin uygulaması gereken yetki.
 * gorev: Flux Tasks ayarındaki rol listesi (flxg_settings[...]) ile eşitlenen yetki.
 */
function flxr_catalog() {
	$groups = array(
		'general' => array(
			'label'  => __( 'General', 'flx-roles' ),
			'active' => true,
			'caps'   => array(
				'read'      => array( 'label' => __( 'Can sign in (own account)', 'flx-roles' ), 'locked' => true ),
				FLXR_PANEL_CAP => array( 'label' => __( 'Opens the WordPress panel (without it: only their own account and the app); can be changed per user', 'flx-roles' ), 'warn' => true ),
				FLXR_APP_CAP   => array( 'label' => __( 'Uses the FluxWP app; can be changed per user', 'flx-roles' ) ),
				FLXR_CAP_REF => array( 'label' => __( 'Can be a referrer (gets a personal referral link, can be chosen as referrer on certificates and donations)', 'flx-roles' ) ),
			),
		),
		'gorev'   => array(
			'label'  => __( 'Tasks', 'flx-roles' ),
			'plugin' => 'Flux Tasks',
			'active' => defined( 'FLXG_VERSION' ),
			'caps'   => array(
				'flxg_use'    => array( 'label' => __( 'Uses Tasks; sees the projects and lists they have access to', 'flx-roles' ), 'gorev' => 'roles_use' ),
				'flxg_create' => array( 'label' => __( 'Creates projects, folders and lists', 'flx-roles' ), 'gorev' => 'roles_create' ),
				'flxg_ai'     => array( 'label' => __( 'Uses AI features in Tasks', 'flx-roles' ), 'gorev' => 'ai_roles' ),
				'flxg_manage' => array( 'label' => __( 'Manages Tasks (sees every project, usage board, settings)', 'flx-roles' ), 'warn' => true ),
			),
		),
		'sertifika' => array(
			'label'  => __( 'Certificates', 'flx-roles' ),
			'plugin' => 'Flux Certificates',
			'active' => defined( 'FLXS_VERSION' ),
			'caps'   => array(
				'flxs_use'       => array( 'label' => __( 'Creates certificates', 'flx-roles' ) ),
				'flxs_own_ref'   => array( 'label' => __( 'Sees only certificates they created or referred', 'flx-roles' ), 'new' => true ),
				'flxs_bulk'      => array( 'label' => __( 'Sends in bulk', 'flx-roles' ) ),
				'flxs_dashboard' => array( 'label' => __( 'Sees the certificate dashboard', 'flx-roles' ), 'new' => true ),
				'flxs_manage'    => array( 'label' => __( 'Manages certificates (all, templates, events, settings)', 'flx-roles' ), 'warn' => true ),
			),
		),
		'bagis'   => array(
			'label'  => __( 'Donations', 'flx-roles' ),
			'plugin' => 'Flux Donate',
			'active' => defined( 'FLXB_VERSION' ),
			'caps'   => array(
				'flxb_view_own'  => array( 'label' => __( 'Sees donations they referred', 'flx-roles' ), 'new' => true ),
				'flxb_donors_own' => array( 'label' => __( 'Lists their own donors (donors of donations they referred)', 'flx-roles' ), 'new' => true ),
				'flxb_create_ref' => array( 'label' => __( 'Creates donations on behalf of others, with themselves as referrer (from the panel or the WhatsApp assistant)', 'flx-roles' ), 'new' => true ),
				'flxb_ref_notify' => array( 'label' => __( 'Gets notified when a donation they referred is paid or cancelled', 'flx-roles' ), 'new' => true ),
				'flxb_dashboard' => array( 'label' => __( 'Sees the donation dashboard (overall totals)', 'flx-roles' ), 'new' => true ),
				'flxb_track'     => array( 'label' => __( 'Runs the process board (approve, send to the service location, upload and send files)', 'flx-roles' ), 'new' => true ),
				'flx_bagis_view' => array( 'label' => __( 'Sees all donations and donors', 'flx-roles' ), 'warn' => true ),
			),
		),
		'cagri'   => array(
			'label'  => __( 'Call Center', 'flx-roles' ),
			'plugin' => 'Flux Chat',
			'active' => defined( 'FLXC_VERSION' ),
			'caps'   => array(
				'flxc_use'         => array( 'label' => __( 'Uses WhatsApp chats', 'flx-roles' ) ),
				'flxc_staff_tools' => array( 'label' => __( 'Uses staff tools in the WhatsApp assistant according to their role (if their number is on their profile)', 'flx-roles' ), 'new' => true ),
				'flxc_staff_org_data' => array( 'label' => __( 'In the WhatsApp assistant, queries and reports the records of everyone in their organization (not only their own)', 'flx-roles' ), 'new' => true ),
				'flxc_manage'      => array( 'label' => __( 'Manages the Call Center (AI assistant, settings)', 'flx-roles' ), 'warn' => true ),
			),
		),
		'studyo'  => array(
			'label'  => __( 'Studio', 'flx-roles' ),
			'plugin' => 'Flux Studio',
			'active' => defined( 'FLXST_VERSION' ),
			'caps'   => array(
				'flxst_use'    => array( 'label' => __( 'Uses Studio (own gallery and shared folders)', 'flx-roles' ), 'new' => true ),
				'flxst_manage' => array( 'label' => __( 'Manages Studio (everyone\'s gallery, settings)', 'flx-roles' ), 'new' => true, 'warn' => true ),
			),
		),
		'rapor'   => array(
			'label'  => __( 'Reports', 'flx-roles' ),
			'plugin' => 'Flux Chat',
			'active' => defined( 'FLXC_VERSION' ),
			'caps'   => array(
				'flx_reports_receive' => array( 'label' => __( 'Can receive daily/periodic reports', 'flx-roles' ), 'new' => true ),
				'flx_reports_view'    => array( 'label' => __( 'Sees overall reports (all staff, totals)', 'flx-roles' ), 'new' => true ),
				'flx_reports_manage'  => array( 'label' => __( 'Sets staff and manager report schedules and motivation messages', 'flx-roles' ), 'new' => true ),
			),
		),
	);
	/**
	 * Filtre: başka paketler kendi grubunu ya da yetkisini ekleyebilir.
	 * array( 'grup' => array( 'label', 'plugin', 'active', 'caps' => array( 'cap' => array( 'label' ) ) ) )
	 */
	return (array) apply_filters( 'flxr_catalog', $groups );
}

/** Kurulumda verilen varsayılan yetkiler. Yönetici: katalogdaki her yetki; panelden eklenen rol: yalnız panele girer. */
function flxr_default_caps( $role ) {
	$staff = array( 'read', FLXR_APP_CAP, FLXR_CAP_REF, 'flxg_use', 'flxs_use', 'flxs_own_ref', 'flxb_view_own', 'flxb_donors_own', 'flxb_create_ref', 'flxb_ref_notify', 'flxc_staff_tools', 'flx_reports_receive' );
	if ( FLXR_ROLE_ADMIN === $role ) {
		$all = array();
		foreach ( flxr_catalog() as $g ) {
			$all = array_merge( $all, array_keys( $g['caps'] ) );
		}
		return array_values( array_unique( $all ) );
	}
	if ( FLXR_ROLE_MANAGER === $role ) {
		return array_merge( $staff, array( FLXR_PANEL_CAP, 'flxs_dashboard', 'flxb_dashboard', 'flx_reports_view', 'flx_reports_manage' ) );
	}
	if ( FLXR_ROLE_LEAD === $role ) {
		return array_merge( $staff, array( 'flxb_track', 'flxb_dashboard', 'flxc_use', 'flxc_staff_org_data', 'flx_reports_view' ) );
	}
	if ( FLXR_ROLE_ACCOUNT === $role ) {
		return array_merge( $staff, array( 'flxb_dashboard', 'flx_bagis_view', 'flxc_staff_org_data', 'flx_reports_view' ) );
	}
	if ( FLXR_ROLE_PARTNER === $role ) {
		return $staff;
	}
	if ( FLXR_ROLE_STAFF === $role ) {
		return $staff;
	}
	return array( 'read', FLXR_APP_CAP );
}

/**
 * Paketlerin uyguladığını bildirdiği yeni yetkiler. Paket tarafı:
 * add_filter( 'flx_role_caps_supported', fn( $c ) => array_merge( (array) $c, array( 'flxb_view_own', 'flxb_dashboard' ) ) );
 */
function flxr_supported_caps() {
	return array_map( 'strval', (array) apply_filters( 'flx_role_caps_supported', array() ) );
}

function flxr_cap_supported( $cap ) {
	foreach ( flxr_catalog() as $g ) {
		if ( isset( $g['caps'][ $cap ] ) ) {
			if ( empty( $g['active'] ) ) {
				return false;
			}
			return empty( $g['caps'][ $cap ]['new'] ) || in_array( $cap, flxr_supported_caps(), true );
		}
	}
	return true;
}

/** Kurulum: roller yoksa varsayılan yetkilerle eklenir; varsa dokunulmaz (panelde yapılan değişiklik korunur). */
function flxr_install() {
	$prev = (int) get_option( 'flxr_db_version' );
	foreach ( flxr_builtin_roles() as $key => $r ) {
		if ( ! get_role( $key ) ) {
			add_role( $key, $r['name'], array_fill_keys( flxr_default_caps( $key ), true ) );
		}
	}
	// 1.1.0: Personel ve İdareci'ye yeni varsayılan yetkiler bir kez eklenir (panelde kapatılan eski yetkilere dokunulmaz).
	if ( $prev && $prev < 2 ) {
		$added = array( 'flxb_donors_own', 'flxb_create_ref', 'flxb_ref_notify', 'flxc_staff_tools', 'flx_reports_receive' );
		foreach ( array( FLXR_ROLE_STAFF, FLXR_ROLE_MANAGER ) as $rk ) {
			$role = get_role( $rk );
			foreach ( $role ? $added : array() as $cap ) {
				$role->add_cap( $cap );
			}
		}
		$m = get_role( FLXR_ROLE_MANAGER );
		foreach ( $m ? array( 'flx_reports_view', 'flx_reports_manage' ) : array() as $cap ) {
			$m->add_cap( $cap );
		}
	}
	// 1.2.0: Yönetici Flux Studio yetkilerini bir kez alır (yönetici katalogdaki her yetkiye sahip).
	if ( $prev && $prev < 3 ) {
		$a = get_role( FLXR_ROLE_ADMIN );
		foreach ( $a ? array( 'flxst_use', 'flxst_manage' ) : array() as $cap ) {
			$a->add_cap( $cap );
		}
	}
	// 1.7.6: stored role names are English (shown in the user's language); old Turkish names are renamed once.
	if ( $prev && $prev < 4 ) {
		foreach ( flxr_legacy_role_names() as $key => $old ) {
			$wp_roles = wp_roles();
			if ( isset( $wp_roles->roles[ $key ] ) && $wp_roles->roles[ $key ]['name'] === $old ) {
				$wp_roles->roles[ $key ]['name']      = flxr_builtin_roles()[ $key ]['name'];
				$wp_roles->role_names[ $key ]         = flxr_builtin_roles()[ $key ]['name'];
				update_option( $wp_roles->role_key, $wp_roles->roles );
			}
		}
	}
	// 1.9.0: Activity Lead, Accounting and Business Partner roles are added above; the Director gets the new process board permission once.
	if ( $prev && $prev < 5 ) {
		$a = get_role( FLXR_ROLE_ADMIN );
		if ( $a ) {
			$a->add_cap( 'flxb_track' );
		}
	}
	// 1.9.2: Accounting and Business Partner can do everything Staff can (Ahmet); added once, later panel changes are kept.
	if ( $prev && $prev < 6 ) {
		foreach ( array( FLXR_ROLE_ACCOUNT, FLXR_ROLE_PARTNER ) as $rk ) {
			$role = get_role( $rk );
			foreach ( $role ? flxr_default_caps( $rk ) : array() as $cap ) {
				$role->add_cap( $cap );
			}
		}
	}
	// 1.11.0: app and panel access are permissions. Every FluxWP role keeps the app; the panel stays with the
	// Director, the Manager and roles added from the panel. Staff, Activity Lead, Accounting and Business Partner
	// use their own account and the app (Ahmet); an administrator can turn the panel on per role or per user.
	if ( $prev && $prev < 8 ) {
		$builtin = array_keys( flxr_builtin_roles() );
		foreach ( array_keys( flxr_roles() ) as $rk ) {
			$role = get_role( $rk );
			if ( ! $role ) {
				continue;
			}
			$role->add_cap( FLXR_APP_CAP );
			if ( in_array( $rk, array( FLXR_ROLE_ADMIN, FLXR_ROLE_MANAGER ), true ) || ! in_array( $rk, $builtin, true ) ) {
				$role->add_cap( FLXR_PANEL_CAP );
			}
		}
	}
	// Flux Admin 1.20.2: the Activity Lead uses the Call Center by default (Ahmet); added once, a later panel change is kept.
	if ( $prev && $prev < 9 ) {
		$lead = get_role( FLXR_ROLE_LEAD );
		if ( $lead ) {
			$lead->add_cap( 'flxc_use' );
		}
	}
	$admin = get_role( 'administrator' );
	if ( $admin && ! $admin->has_cap( FLXR_CAP_REF ) ) {
		$admin->add_cap( FLXR_CAP_REF );
	}
	flxr_sync_gorev();
	// 1.11.0: user activity log table.
	if ( function_exists( 'flxr_activity_install' ) ) {
		flxr_activity_install();
	}
	update_option( 'flxr_db_version', FLXR_DB_VERSION, false );
	if ( false === get_option( 'flxr_settings', false ) ) {
		add_option( 'flxr_settings', flxr_default_settings(), '', false );
	}
}

function flxr_default_settings() {
	return array(
		'ref_days' => 30,
		'home'     => array(),
	);
}

function flxr_settings() {
	$s = get_option( 'flxr_settings', array() );
	$s = wp_parse_args( is_array( $s ) ? $s : array(), flxr_default_settings() );
	$s['home'] = (array) $s['home'];
	return $s;
}

function flxr_setting( $key ) {
	$s = flxr_settings();
	return $s[ $key ] ?? null;
}

/** Rolün bu yetkisi açık mı? Görev yetkileri Görev ayarındaki rol listesinden de gelir. */
function flxr_role_has( $role_key, $cap ) {
	$role = get_role( $role_key );
	if ( ! $role ) {
		return false;
	}
	if ( ! empty( $role->capabilities[ $cap ] ) ) {
		return true;
	}
	$key = flxr_gorev_setting_key( $cap );
	if ( $key && function_exists( 'flxg_setting' ) ) {
		return in_array( $role_key, (array) flxg_setting( $key ), true );
	}
	return false;
}

function flxr_gorev_setting_key( $cap ) {
	$c = flxr_catalog();
	return isset( $c['gorev']['caps'][ $cap ]['gorev'] ) ? (string) $c['gorev']['caps'][ $cap ]['gorev'] : '';
}

/** Yetkiyi aç/kapat (yönetici rolü hariç). Görev yetkisi Görev ayarındaki rol listesine de yazılır. */
function flxr_set_role_cap( $role_key, $cap, $on ) {
	$role = get_role( $role_key );
	if ( ! $role || 'administrator' === $role_key ) {
		return;
	}
	if ( $on && empty( $role->capabilities[ $cap ] ) ) {
		$role->add_cap( $cap );
	} elseif ( ! $on && isset( $role->capabilities[ $cap ] ) ) {
		$role->remove_cap( $cap );
	}
	$key = flxr_gorev_setting_key( $cap );
	if ( $key && function_exists( 'flxg_setting' ) && function_exists( 'flxg_update_settings' ) ) {
		$list = array_values( array_filter( (array) flxg_setting( $key ), 'is_string' ) );
		$has  = in_array( $role_key, $list, true );
		if ( $on && ! $has ) {
			$list[] = $role_key;
			flxg_update_settings( array( $key => $list ) );
		} elseif ( ! $on && $has ) {
			flxg_update_settings( array( $key => array_values( array_diff( $list, array( $role_key ) ) ) ) );
		}
	}
}

/**
 * Flux Tasks atanabilir kişi listesini rol ayarından (roles_use) alır; rolün flxg_use yetkisi varsa
 * rol bu listeye de eklenir. Görev sonradan kurulursa ilk yönetici isteğinde bir kez çalışır.
 */
function flxr_sync_gorev() {
	if ( ! function_exists( 'flxg_setting' ) ) {
		return;
	}
	foreach ( array_keys( flxr_roles() ) as $rk ) {
		$role = get_role( $rk );
		if ( ! $role ) {
			continue;
		}
		foreach ( flxr_catalog()['gorev']['caps'] as $cap => $c ) {
			if ( ! empty( $role->capabilities[ $cap ] ) ) {
				flxr_set_role_cap( $rk, $cap, true );
			}
		}
	}
	update_option( 'flxr_gorev_synced', 1, false );
}
add_action(
	'admin_init',
	function () {
		if ( defined( 'FLXG_VERSION' ) && ! get_option( 'flxr_gorev_synced' ) && current_user_can( 'manage_options' ) ) {
			flxr_sync_gorev();
		}
	}
);

/** Varsayılana döndür: rolün yalnız katalogdaki yetkileri varsayılan hâline gelir. */
function flxr_reset_role( $role_key ) {
	$defaults = flxr_default_caps( $role_key );
	foreach ( flxr_catalog() as $g ) {
		foreach ( array_keys( $g['caps'] ) as $cap ) {
			flxr_set_role_cap( $role_key, $cap, in_array( $cap, $defaults, true ) );
		}
	}
}

/** Role names are shown in the user's language. */
add_filter(
	'gettext_with_context',
	function ( $translation, $text, $context, $domain ) {
		if ( 'User role' === $context && 'default' === $domain ) {
			foreach ( flxr_roles() as $r ) {
				if ( $r['name'] === $text ) {
					return $r['label'];
				}
			}
			foreach ( flxr_legacy_role_names() as $key => $old ) {
				if ( $old === $text && isset( flxr_roles()[ $key ] ) ) {
					return flxr_roles()[ $key ]['label'];
				}
			}
		}
		return $translation;
	},
	10,
	4
);

/** Flux Admin › Yetkiler tablosunda okunur adlar. */
add_filter(
	'flxa_cap_labels',
	function ( $labels ) {
		foreach ( flxr_catalog() as $g ) {
			foreach ( $g['caps'] as $cap => $c ) {
				if ( 0 === strpos( $cap, 'flx' ) && ! isset( $labels[ $cap ] ) ) {
					$labels[ $cap ] = $c['label'];
				}
			}
		}
		return $labels;
	}
);
