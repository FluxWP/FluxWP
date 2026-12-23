<?php
/**
 * Typed values the Roles service returns (GraphQL and Flux AI read the same shapes).
 *
 * @package flx-roles
 */

defined( 'ABSPATH' ) || exit;

require_once dirname( __DIR__ ) . '/access.php';

/**
 * A FluxWP role: built-in (Director, Manager, Activity Lead, Accounting, Staff, Business Partner) or added from the panel.
 */
final class FLXR_Role {

	/**
	 * @param string       $key          Role key (flx_personel …).
	 * @param string       $label        Name in the user's language.
	 * @param string       $description  What the role is for.
	 * @param bool         $custom       Added from the panel (can be deleted).
	 * @param int          $member_count People with the role.
	 * @param list<string> $capabilities Catalog capabilities that are on.
	 * @param string       $home         Screen after login (flxr_home_choices key).
	 */
	public function __construct(
		public readonly string $key,
		public readonly string $label,
		public readonly string $description,
		public readonly bool $custom,
		public readonly int $member_count,
		public readonly array $capabilities,
		public readonly string $home,
	) {}
}

/**
 * One row of the Roles and access table.
 */
final class FLXR_Capability {

	/**
	 * @param string $key     Capability name.
	 * @param string $label   What it allows.
	 * @param bool   $locked  Always on (can enter the admin panel).
	 * @param bool   $broad   Gives wide access (shown with a warning).
	 * @param bool   $pending On, but the package does not enforce it yet (needs an update).
	 */
	public function __construct(
		public readonly string $key,
		public readonly string $label,
		public readonly bool $locked,
		public readonly bool $broad,
		public readonly bool $pending,
	) {}
}

/**
 * A package group of the table.
 */
final class FLXR_Capability_Group {

	/**
	 * @param string                $key          Group key (general, gorev …).
	 * @param string                $label        Group label.
	 * @param string|null           $plugin       Package name; null for General.
	 * @param bool                  $active       The package is installed.
	 * @param list<FLXR_Capability> $capabilities Rows.
	 */
	public function __construct(
		public readonly string $key,
		public readonly string $label,
		public readonly ?string $plugin,
		public readonly bool $active,
		public readonly array $capabilities,
	) {}
}

/**
 * A person in a role.
 */
final class FLXR_Member {

	/**
	 * @param int    $user_id       User ID.
	 * @param string $name          Display name.
	 * @param string $email         E-mail.
	 * @param string $phone         WhatsApp number, digits with country code ('' = none).
	 * @param string $edit_url      Profile edit address.
	 * @param string $referral_link Personal referral link ('' = cannot be a referrer).
	 * @param string $first_name    First name.
	 * @param string $last_name     Last name.
	 * @param string $role          FluxWP role key ('' = none).
	 * @param string $role_label    Role name.
	 * @param int    $org_id        Organization ID (0 = none).
	 * @param string $org_name      Organization name.
	 * @param string $iban          Own IBAN, no spaces ('' = none).
	 * @param string $iban_holder   Account holder.
	 * @param bool   $admin         WordPress administrator (role cannot be set here).
	 * @param string       $login      Username (1.9.0).
	 * @param string       $registered Registration time, UTC, Y-m-d H:i:s.
	 * @param string       $wp_role    Main WordPress role key: the FluxWP role, else the first role ('' = none).
	 * @param list<string> $role_names Names of every WordPress role the user has.
	 * @param string       $delete_url WordPress "delete user" page ('' = not allowed, e.g. yourself).
	 * @param bool         $is_self    The signed-in user.
	 * @param bool         $active     Account active (1.11.0); inactive = no access at all.
	 * @param int          $inactive_since Unix time it was made inactive (0 = active).
	 * @param int          $last_login Unix time of the last sign-in (0 = never / not recorded).
	 * @param int          $last_seen  Unix time of the last request (0 = not recorded).
	 * @param string       $status_block Why the viewer may not change the status ('' = may).
	 * @param FLXR_Access|null $panel  WordPress panel access.
	 * @param FLXR_Access|null $app    App access.
	 * @param bool         $must_change_password A temporary password is set; the user chooses a new one at the next sign-in.
	 * @param string       $access_block Why the viewer may not change access or the password ('' = may).
	 */
	public function __construct(
		public readonly int $user_id,
		public readonly string $name,
		public readonly string $email,
		public readonly string $phone,
		public readonly string $edit_url,
		public readonly string $referral_link,
		public readonly string $first_name = '',
		public readonly string $last_name = '',
		public readonly string $role = '',
		public readonly string $role_label = '',
		public readonly int $org_id = 0,
		public readonly string $org_name = '',
		public readonly string $iban = '',
		public readonly string $iban_holder = '',
		public readonly bool $admin = false,
		public readonly string $login = '',
		public readonly string $registered = '',
		public readonly string $wp_role = '',
		public readonly array $role_names = array(),
		public readonly string $delete_url = '',
		public readonly bool $is_self = false,
		public readonly bool $active = true,
		public readonly int $inactive_since = 0,
		public readonly int $last_login = 0,
		public readonly int $last_seen = 0,
		public readonly string $status_block = '',
		public readonly ?FLXR_Access $panel = null,
		public readonly ?FLXR_Access $app = null,
		public readonly bool $must_change_password = false,
		public readonly string $access_block = '',
	) {}
}

/**
 * Panel or app access of a user (1.11.0).
 */
final class FLXR_Access {

	/**
	 * @param bool   $default   What the user's role gives.
	 * @param string $override  Per-user setting: 'on', 'off' or '' (the role decides).
	 * @param bool   $effective The result.
	 * @param bool   $fixed     Cannot be changed (an administrator always has the panel).
	 */
	public function __construct(
		public readonly bool $default,
		public readonly string $override,
		public readonly bool $effective,
		public readonly bool $fixed,
	) {}
}

/**
 * A WordPress role in the Users screen filter and the user form (1.9.0).
 */
final class FLXR_User_Role {

	/**
	 * @param string $key        Role key.
	 * @param string $label      Role name in the user's language.
	 * @param int    $count      Number of users with the role.
	 * @param bool   $flux       A FluxWP role (organization and own IBAN apply).
	 * @param bool   $assignable The signed-in user may give this role.
	 */
	public function __construct(
		public readonly string $key,
		public readonly string $label,
		public readonly int $count,
		public readonly bool $flux,
		public readonly bool $assignable,
	) {}
}

/**
 * An organization a person can belong to (flxr_orgs).
 */
final class FLXR_Org {

	public function __construct(
		public readonly int $id,
		public readonly string $name,
	) {}
}

/**
 * Screen after login choice.
 */
final class FLXR_Home_Choice {

	public function __construct(
		public readonly string $key,
		public readonly string $label,
	) {}
}

/**
 * Settings and links of the Roles and access page.
 */
final class FLXR_Config {

	/**
	 * @param int                    $referral_days   Referral link lifetime in days (1–365).
	 * @param list<FLXR_Home_Choice> $home_choices    Screen after login choices.
	 * @param string                 $new_user_url    Add user page.
	 * @param string|null            $permissions_url Flux Admin › Permissions (null without Flux Admin).
	 */
	public function __construct(
		public readonly int $referral_days,
		public readonly array $home_choices,
		public readonly string $new_user_url,
		public readonly ?string $permissions_url,
	) {}
}
