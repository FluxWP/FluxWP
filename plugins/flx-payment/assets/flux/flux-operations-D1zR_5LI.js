var e={id:`1ca49b34f117b7ac552c929bde0588899c760959aa9b79609f629786e0b10362`,name:`FlxAdminCapsRestore`,kind:`mutation`,plugin:`flx-admin`,document:`mutation FlxAdminCapsRestore($input: FlxAdminCapsRestoreInput!) {
  flxAdminCapsRestore(input: $input) {
    caps {
      ...FlxAdminCapsFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAdminCapsFields on FlxAdminCaps {
  roles {
    key
    label
    userCount
    isAdministrator
    granted
  }
  groups {
    key
    label
    capabilities {
      key
      label
    }
  }
  backupAt {
    iso
    label
  }
}`},t={id:`e13320fd86a143dffd7f3d635d5c1d71e5fb878e8704d8d973d71573220d6105`,name:`FlxAdminCapsSave`,kind:`mutation`,plugin:`flx-admin`,document:`mutation FlxAdminCapsSave($input: FlxAdminCapsSaveInput!) {
  flxAdminCapsSave(input: $input) {
    caps {
      ...FlxAdminCapsFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAdminCapsFields on FlxAdminCaps {
  roles {
    key
    label
    userCount
    isAdministrator
    granted
  }
  groups {
    key
    label
    capabilities {
      key
      label
    }
  }
  backupAt {
    iso
    label
  }
}`},n={id:`0466b867177e171b259ec3667c8becb5d880f4519688510e3af1bbb8e6a7a427`,name:`FlxAdminCapsScreen`,kind:`query`,plugin:`flx-admin`,document:`query FlxAdminCapsScreen {
  flxAdminCaps {
    ...FlxAdminCapsFields
  }
}

fragment FlxAdminCapsFields on FlxAdminCaps {
  roles {
    key
    label
    userCount
    isAdministrator
    granted
  }
  groups {
    key
    label
    capabilities {
      key
      label
    }
  }
  backupAt {
    iso
    label
  }
}`},r={id:`b8757243aa99ee7e2a5a102a2badaeb0fa69f51a6e630fba153831919da6e3d5`,name:`FlxAdminMenuLayoutsSave`,kind:`mutation`,plugin:`flx-admin`,document:`mutation FlxAdminMenuLayoutsSave($input: FlxAdminMenuLayoutsSaveInput!) {
  flxAdminMenuLayoutsSave(input: $input) {
    layouts {
      ...FlxAdminMenuLayoutFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAdminMenuEntryFields on FlxAdminMenuEntry {
  type
  label
  collapsed
  slug
  hidden
  blocked
  subHidden
  platformsOff
}

fragment FlxAdminMenuLayoutFields on FlxAdminMenuLayout {
  role
  custom
  entries {
    ...FlxAdminMenuEntryFields
  }
  bottom
  access
}`},i={id:`6abf2fee616f4018f122022f2fe89daeeae06431b8ef159b3aa0c5e88a85d27d`,name:`FlxAdminMenuScreen`,kind:`query`,plugin:`flx-admin`,document:`query FlxAdminMenuScreen {
  flxAdminMenuEditor {
    catalog {
      slug
      label
      capability
      icon
      iconSvg
      url
      submenu {
        slug
        label
        capability
      }
    }
    roles {
      key
      label
      userCount
    }
    layouts {
      ...FlxAdminMenuLayoutFields
    }
    defaults {
      entries {
        ...FlxAdminMenuEntryFields
      }
      bottom
    }
    platforms {
      key
      label
    }
    unblockable
  }
}

fragment FlxAdminMenuEntryFields on FlxAdminMenuEntry {
  type
  label
  collapsed
  slug
  hidden
  blocked
  subHidden
  platformsOff
}

fragment FlxAdminMenuLayoutFields on FlxAdminMenuLayout {
  role
  custom
  entries {
    ...FlxAdminMenuEntryFields
  }
  bottom
  access
}`},a={id:`9c2ae4ab93f6de3a5fef79082f70a8285b9a5adceb396d4d72dba1bc5cc26a08`,name:`FlxAdminSettingsScreen`,kind:`query`,plugin:`flx-admin`,document:`query FlxAdminSettingsScreen {
  flxAdminSettings {
    ...FlxAdminSettingsFields
  }
  flxAdminSettingsConfig {
    ...FlxAdminSettingsConfigFields
  }
}

fragment FlxAdminColorsFields on FlxAdminColors {
  bg
  side
  surface
  text
}

fragment FlxAdminSettingsConfigFields on FlxAdminSettingsConfig {
  siteName
  defaultAccent
  colorDefaults {
    light {
      ...FlxAdminColorsFields
    }
    dark {
      ...FlxAdminColorsFields
    }
  }
  dashStatChoices {
    key
    label
  }
  pwaPossible
  pwaIconUrl
  pwaDefaultName
  pwaDefaultShort
  systemUrl
}

fragment FlxAdminSettingsFields on FlxAdminSettings {
  enabled
  brand
  subtitle
  logo {
    id
    name
    thumb
    url
  }
  logoUrl
  accent
  mode
  darkExclude
  lineIcons
  logoStyle
  bottomBar
  appRail
  appSwitcher
  fastNav
  palette
  login
  heartbeat
  theme {
    radius
    font
    fontCustom
    fontSize
    density
    pageWidth
    light {
      ...FlxAdminColorsFields
    }
    dark {
      ...FlxAdminColorsFields
    }
  }
  dashHeader
  dashStats
  quickLinks
  pwa
  pwaName
  pwaShort
}`},o={id:`e297bb2fed39e9d7710b50b08c3e6d624e35d6a175c55c97a2fe0a0ce9e9281f`,name:`FlxAdminSettingsUpdate`,kind:`mutation`,plugin:`flx-admin`,document:`mutation FlxAdminSettingsUpdate($input: FlxAdminSettingsUpdateInput!) {
  flxAdminSettingsUpdate(input: $input) {
    settings {
      ...FlxAdminSettingsFields
    }
    config {
      ...FlxAdminSettingsConfigFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAdminColorsFields on FlxAdminColors {
  bg
  side
  surface
  text
}

fragment FlxAdminSettingsConfigFields on FlxAdminSettingsConfig {
  siteName
  defaultAccent
  colorDefaults {
    light {
      ...FlxAdminColorsFields
    }
    dark {
      ...FlxAdminColorsFields
    }
  }
  dashStatChoices {
    key
    label
  }
  pwaPossible
  pwaIconUrl
  pwaDefaultName
  pwaDefaultShort
  systemUrl
}

fragment FlxAdminSettingsFields on FlxAdminSettings {
  enabled
  brand
  subtitle
  logo {
    id
    name
    thumb
    url
  }
  logoUrl
  accent
  mode
  darkExclude
  lineIcons
  logoStyle
  bottomBar
  appRail
  appSwitcher
  fastNav
  palette
  login
  heartbeat
  theme {
    radius
    font
    fontCustom
    fontSize
    density
    pageWidth
    light {
      ...FlxAdminColorsFields
    }
    dark {
      ...FlxAdminColorsFields
    }
  }
  dashHeader
  dashStats
  quickLinks
  pwa
  pwaName
  pwaShort
}`},s={id:`15576c276018086831114da1ff501c31ce16011c5c4d42a30db693cc098ad75b`,name:`FlxAdsAudienceCreate`,kind:`mutation`,plugin:`flx-ads`,document:`mutation FlxAdsAudienceCreate($input: FlxAdsAudienceCreateInput!) {
  flxAdsAudienceCreate(input: $input) {
    ok
    errors {
      code
      message
      field
    }
  }
}`},c={id:`8e00b2b06e97bddea533211028e4625fbe614cdeff5df60b79721a1bf3a447f8`,name:`FlxAdsAudienceDelete`,kind:`mutation`,plugin:`flx-ads`,document:`mutation FlxAdsAudienceDelete($input: FlxAdsAudienceDeleteInput!) {
  flxAdsAudienceDelete(input: $input) {
    ok
    errors {
      code
      message
      field
    }
  }
}`},l={id:`e331debbfac30bc1a1933d4c25decd870765d7d48be844c20f11584aa18854c4`,name:`FlxAdsAudienceLookalike`,kind:`mutation`,plugin:`flx-ads`,document:`mutation FlxAdsAudienceLookalike($input: FlxAdsAudienceLookalikeInput!) {
  flxAdsAudienceLookalike(input: $input) {
    ok
    errors {
      code
      message
      field
    }
  }
}`},u={id:`37c074f16556d30dd0de810739258178dbf8ebd7621a828ae9f001843a4b600c`,name:`FlxAdsAudiences`,kind:`query`,plugin:`flx-ads`,document:`query FlxAdsAudiences {
  flxAdsAudiences {
    ...FlxAdsAudiencesPage
  }
}

fragment FlxAdsAudience on FlxAdsAudience {
  id
  name
  kind
  metaId
  groupLabel
  purpose
  purposeLabel
  count
  syncedAt {
    iso
    label
    relative
  }
  error
  added
  removed
  canSync
  holdout
}

fragment FlxAdsAudienceSource on FlxAdsAudienceSource {
  key
  label
  people
}

fragment FlxAdsAudiencesPage on FlxAdsAudiencesPage {
  crmReady
  metaReady
  audiences {
    ...FlxAdsAudience
  }
  sources {
    ...FlxAdsAudienceSource
  }
  purposes {
    ...FlxAdsOption
  }
  customAudiences {
    ...FlxAdsOption
  }
}

fragment FlxAdsOption on FlxAdsOption {
  key
  label
}`},d={id:`ff4ef120d9023d952ce2d8437b3aa7f42ba9445c11452521e7a9f657ed37cdf0`,name:`FlxAdsAudienceSync`,kind:`mutation`,plugin:`flx-ads`,document:`mutation FlxAdsAudienceSync($input: FlxAdsAudienceSyncInput!) {
  flxAdsAudienceSync(input: $input) {
    ok
    errors {
      code
      message
      field
    }
  }
}`},f={id:`703996eb7a33f7182b5e7467dd8a5c6b40efe23f63ceda425587a57cbcf9f643`,name:`FlxAdsCampaign`,kind:`query`,plugin:`flx-ads`,document:`query FlxAdsCampaign($id: String!, $range: String) {
  flxAdsCampaign(id: $id, range: $range) {
    ...FlxAdsCampaignDetail
  }
}

fragment FlxAdsAdRow on FlxAdsAdRow {
  id
  name
  effective
  statusLabel
  statusTone
  thumb
  title
  canPause
  active
  spend {
    amount
    currency
    formatted
  }
  impressions
  clicks
  ctr
}

fragment FlxAdsAdsetRow on FlxAdsAdsetRow {
  id
  name
  effective
  statusLabel
  statusTone
  budgetLabel
  who
  canPause
  active
  dailyBudget
  spend {
    amount
    currency
    formatted
  }
  impressions
  clicks
  ctr
  ads {
    ...FlxAdsAdRow
  }
}

fragment FlxAdsBreakdownRow on FlxAdsBreakdownRow {
  label
  spend {
    amount
    currency
    formatted
  }
  clicks
  share
}

fragment FlxAdsCampaignDetail on FlxAdsCampaignDetail {
  range
  error
  currency
  id
  name
  effective
  statusLabel
  statusTone
  summary
  canPause
  active
  dailyBudget
  adsets {
    ...FlxAdsAdsetRow
  }
  ageGender {
    ...FlxAdsBreakdownRow
  }
  placement {
    ...FlxAdsBreakdownRow
  }
}`},p={id:`7ecd311b8a7e72f9192857c757cd218bc834ec7ffc3d6a498f99fde98c124c54`,name:`FlxAdsCampaignBudget`,kind:`mutation`,plugin:`flx-ads`,document:`mutation FlxAdsCampaignBudget($input: FlxAdsCampaignBudgetInput!) {
  flxAdsCampaignBudget(input: $input) {
    ok
    errors {
      code
      message
      field
    }
  }
}`},m={id:`53a30b5fbd31c8b762b44748f6ff3bc66fd2501fceece1d2d19f4bfefc14296a`,name:`FlxAdsCampaigns`,kind:`query`,plugin:`flx-ads`,document:`query FlxAdsCampaigns($range: String) {
  flxAdsCampaigns(range: $range) {
    ...FlxAdsCampaignList
  }
}

fragment FlxAdsCampaignList on FlxAdsCampaignList {
  range
  ranges {
    ...FlxAdsOption
  }
  error
  currency
  since
  until
  sinceLabel
  untilLabel
  totals {
    ...FlxAdsCampaignTotals
  }
  rows {
    ...FlxAdsCampaignRow
  }
}

fragment FlxAdsCampaignRow on FlxAdsCampaignRow {
  id
  name
  effective
  statusLabel
  statusTone
  objective
  objectiveLabel
  budgetLabel
  canPause
  active
  dailyBudget
  spend {
    amount
    currency
    formatted
  }
  impressions
  clicks
  ctr
  payments
  income {
    amount
    currency
    formatted
  }
  roas
  roasLevel
}

fragment FlxAdsCampaignTotals on FlxAdsCampaignTotals {
  spend {
    amount
    currency
    formatted
  }
  income {
    amount
    currency
    formatted
  }
  payments
  roas
  active
  count
}

fragment FlxAdsOption on FlxAdsOption {
  key
  label
}`},h={id:`f4fc0945c371238c1d09e1e55c05d2104f3c6ac94ba5ad3df1ebb799eb5ae1bd`,name:`FlxAdsCampaignStatus`,kind:`mutation`,plugin:`flx-ads`,document:`mutation FlxAdsCampaignStatus($input: FlxAdsCampaignStatusInput!) {
  flxAdsCampaignStatus(input: $input) {
    ok
    errors {
      code
      message
      field
    }
  }
}`},g={id:`9366271e73db1168ecb85a047953c4758cbe2dd3a4c91b3cd7fdcbd2f3f79e18`,name:`FlxAdsChangeHistory`,kind:`query`,plugin:`flx-ads`,document:`query FlxAdsChangeHistory($limit: Int) {
  flxAdsChangeHistory(limit: $limit) {
    ...FlxAdsChange
  }
}

fragment FlxAdsChange on FlxAdsChange {
  at {
    iso
    label
    relative
  }
  name
  change
  who
  channel
}`},_={id:`c862bf2e2dfad06e84f85be950d8696400d6faa25ba3480c36283bcface3e422`,name:`FlxAdsConnectionTest`,kind:`mutation`,plugin:`flx-ads`,document:`mutation FlxAdsConnectionTest($input: FlxAdsConnectionTestInput!) {
  flxAdsConnectionTest(input: $input) {
    test {
      ...FlxAdsTest
    }
    settings {
      ...FlxAdsSettings
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAdsPlatformState on FlxAdsPlatformState {
  key
  label
  on
  ready
  canTest
  test {
    ...FlxAdsTest
  }
}

fragment FlxAdsSecret on FlxAdsSecret {
  set
  mask
  fromConfig
}

fragment FlxAdsSettings on FlxAdsSettings {
  metaOn
  metaPixel
  metaToken {
    ...FlxAdsSecret
  }
  metaTest
  metaAccount
  metaPage
  metaAdsToken {
    ...FlxAdsSecret
  }
  tiktokOn
  tiktokPixel
  tiktokToken {
    ...FlxAdsSecret
  }
  tiktokTest
  ga4On
  ga4Id
  ga4ThemeId
  ga4Secret {
    ...FlxAdsSecret
  }
  consent
  pii
  browser
  windowDays
  optRoas
  optMinSpend
  platforms {
    ...FlxAdsPlatformState
  }
}

fragment FlxAdsTest on FlxAdsTest {
  ok
  message
  at {
    iso
    label
    relative
  }
}`},v={id:`683c3cf442655c7a16dcb6d4f80e8e34076f2d19cc410f7bf1b53f473be0c5d6`,name:`FlxAdsContext`,kind:`query`,plugin:`flx-ads`,document:`query FlxAdsContext {
  flxAdsContext {
    ...FlxAdsContext
  }
}

fragment FlxAdsContext on FlxAdsContext {
  canManage
  metaReady
  aiReady
  crmReady
  openSuggestions
  baseCurrency
  version
  tabs
}`},y={id:`6c177b16c9b3bc709cd8b09885247c84de6832111cc6cf5bf2c628028e13a325`,name:`FlxAdsDraft`,kind:`query`,plugin:`flx-ads`,document:`query FlxAdsDraft($id: String!) {
  flxAdsDraft(id: $id) {
    ...FlxAdsDraft
  }
}

fragment FlxAdsDraft on FlxAdsDraft {
  id
  status
  name
  objective
  link
  dailyBudget
  start
  end
  adsets {
    ...FlxAdsDraftAdset
  }
  ads {
    ...FlxAdsDraftAd
  }
  notes
  brief
  sent
  error
  sendSummary
}

fragment FlxAdsDraftAd on FlxAdsDraftAd {
  name
  text
  headline
  description
  cta
  image
}

fragment FlxAdsDraftAdset on FlxAdsDraftAdset {
  name
  ageMin
  ageMax
  gender
  countries
  audiences
  exclude
  share
}`},b={id:`c997b63c709ba8710ac23ba497313e41cd5eee794dfc2325e7a260ec4c663148`,name:`FlxAdsDraftDelete`,kind:`mutation`,plugin:`flx-ads`,document:`mutation FlxAdsDraftDelete($input: FlxAdsDraftDeleteInput!) {
  flxAdsDraftDelete(input: $input) {
    ok
    errors {
      code
      message
      field
    }
  }
}`},x={id:`89515abbbb3f4bf1d730ff46dab90bd993a25a75f787d3d80828f561f64922e2`,name:`FlxAdsDraftDuplicate`,kind:`mutation`,plugin:`flx-ads`,document:`mutation FlxAdsDraftDuplicate($input: FlxAdsDraftDuplicateInput!) {
  flxAdsDraftDuplicate(input: $input) {
    id
    errors {
      code
      message
      field
    }
  }
}`},S={id:`5ceedef8952188c75b1fb5538e26d371371a6d0f40200f3828a72655d1927b49`,name:`FlxAdsDraftGenerate`,kind:`mutation`,plugin:`flx-ads`,document:`mutation FlxAdsDraftGenerate($input: FlxAdsDraftGenerateInput!) {
  flxAdsDraftGenerate(input: $input) {
    id
    draft {
      ...FlxAdsDraft
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAdsDraft on FlxAdsDraft {
  id
  status
  name
  objective
  link
  dailyBudget
  start
  end
  adsets {
    ...FlxAdsDraftAdset
  }
  ads {
    ...FlxAdsDraftAd
  }
  notes
  brief
  sent
  error
  sendSummary
}

fragment FlxAdsDraftAd on FlxAdsDraftAd {
  name
  text
  headline
  description
  cta
  image
}

fragment FlxAdsDraftAdset on FlxAdsDraftAdset {
  name
  ageMin
  ageMax
  gender
  countries
  audiences
  exclude
  share
}`},C={id:`7879833baa361069f8eca473c5b924722775b589b7abfeaf8b404ca2a3cb76e0`,name:`FlxAdsDraftSave`,kind:`mutation`,plugin:`flx-ads`,document:`mutation FlxAdsDraftSave($input: FlxAdsDraftSaveInput!) {
  flxAdsDraftSave(input: $input) {
    id
    draft {
      ...FlxAdsDraft
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAdsDraft on FlxAdsDraft {
  id
  status
  name
  objective
  link
  dailyBudget
  start
  end
  adsets {
    ...FlxAdsDraftAdset
  }
  ads {
    ...FlxAdsDraftAd
  }
  notes
  brief
  sent
  error
  sendSummary
}

fragment FlxAdsDraftAd on FlxAdsDraftAd {
  name
  text
  headline
  description
  cta
  image
}

fragment FlxAdsDraftAdset on FlxAdsDraftAdset {
  name
  ageMin
  ageMax
  gender
  countries
  audiences
  exclude
  share
}`},w={id:`0430cfde4021f60d470591cea01d3f32d9018718afc438e364d879f2b9ce05a3`,name:`FlxAdsDraftSend`,kind:`mutation`,plugin:`flx-ads`,document:`mutation FlxAdsDraftSend($input: FlxAdsDraftSendInput!) {
  flxAdsDraftSend(input: $input) {
    ok
    draft {
      ...FlxAdsDraft
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAdsDraft on FlxAdsDraft {
  id
  status
  name
  objective
  link
  dailyBudget
  start
  end
  adsets {
    ...FlxAdsDraftAdset
  }
  ads {
    ...FlxAdsDraftAd
  }
  notes
  brief
  sent
  error
  sendSummary
}

fragment FlxAdsDraftAd on FlxAdsDraftAd {
  name
  text
  headline
  description
  cta
  image
}

fragment FlxAdsDraftAdset on FlxAdsDraftAdset {
  name
  ageMin
  ageMax
  gender
  countries
  audiences
  exclude
  share
}`},T={id:`80e7b7ac54b372c91d5f722cc70b41eabf6ea670420a9cfd1f51b79ae2ea7fee`,name:`FlxAdsExperimentChoices`,kind:`query`,plugin:`flx-ads`,document:`query FlxAdsExperimentChoices {
  flxAdsExperimentChoices {
    ...FlxAdsExperimentChoices
  }
}

fragment FlxAdsAdChoice on FlxAdsAdChoice {
  key
  label
}

fragment FlxAdsAdGroup on FlxAdsAdGroup {
  campaign
  ads {
    ...FlxAdsAdChoice
  }
}

fragment FlxAdsExperimentChoices on FlxAdsExperimentChoices {
  metaReady
  today
  defaultEnd
  adGroups {
    ...FlxAdsAdGroup
  }
  audiences {
    ...FlxAdsHoldoutAudience
  }
}

fragment FlxAdsHoldoutAudience on FlxAdsHoldoutAudience {
  id
  label
}`},E={id:`033461a44cc988fdecba7a868f94beeae673e05e99e6a0f651dcc6f8ddf15cde`,name:`FlxAdsExperimentCreate`,kind:`mutation`,plugin:`flx-ads`,document:`mutation FlxAdsExperimentCreate($input: FlxAdsExperimentCreateInput!) {
  flxAdsExperimentCreate(input: $input) {
    id
    errors {
      code
      message
      field
    }
  }
}`},D={id:`b4802892f86bf8733e5fc2ecb0b9d2ac6424cb559f383444df60206dbea03941`,name:`FlxAdsExperimentDelete`,kind:`mutation`,plugin:`flx-ads`,document:`mutation FlxAdsExperimentDelete($input: FlxAdsExperimentDeleteInput!) {
  flxAdsExperimentDelete(input: $input) {
    ok
    errors {
      code
      message
      field
    }
  }
}`},O={id:`c6afed85d499801f21da2e4e8d69e4a9c7369bcfe7a5f3559725e49ec45c846b`,name:`FlxAdsExperimentFinish`,kind:`mutation`,plugin:`flx-ads`,document:`mutation FlxAdsExperimentFinish($input: FlxAdsExperimentFinishInput!) {
  flxAdsExperimentFinish(input: $input) {
    ok
    errors {
      code
      message
      field
    }
  }
}`},k={id:`69240b9776427bfac198af5f47566fdccc7671ccac938c9659fc647594b8f82d`,name:`FlxAdsExperimentPauseLoser`,kind:`mutation`,plugin:`flx-ads`,document:`mutation FlxAdsExperimentPauseLoser($input: FlxAdsExperimentPauseLoserInput!) {
  flxAdsExperimentPauseLoser(input: $input) {
    ok
    errors {
      code
      message
      field
    }
  }
}`},A={id:`a3f180f5122d49e555d7df40fa228d92e2b708ca41c4a91320a077bdeda9b4fa`,name:`FlxAdsExperiments`,kind:`query`,plugin:`flx-ads`,document:`query FlxAdsExperiments {
  flxAdsExperiments {
    ...FlxAdsExperiment
  }
}

fragment FlxAdsExperiment on FlxAdsExperiment {
  id
  type
  typeLabel
  name
  status
  running
  start
  end
  startLabel
  endLabel
  subject
  ok
  error
  headA
  headB
  table {
    ...FlxAdsExpTableRow
  }
  winner
  confidence
  small
  verdict
  loserAd {
    ...FlxAdsLoserAd
  }
}

fragment FlxAdsExpTableRow on FlxAdsExpTableRow {
  label
  a
  b
}

fragment FlxAdsLoserAd on FlxAdsLoserAd {
  id
  name
}`},j={id:`5d9d75833ba1fb533a368cd8154d472de9ffe0d605789f804ccc81ebf680b89c`,name:`FlxAdsHeartbeat`,kind:`mutation`,plugin:`flx-ads`,document:`mutation FlxAdsHeartbeat($input: FlxAdsHeartbeatInput!) {
  flxAdsHeartbeat(input: $input) {
    ok
    openSuggestions
    errors {
      code
      message
      field
    }
  }
}`},M={id:`e0f9c37d4069b16c70279171e21bb762df8274cb70cf6d2e92170a46624d8530`,name:`FlxAdsLinkBuilder`,kind:`query`,plugin:`flx-ads`,document:`query FlxAdsLinkBuilder {
  flxAdsLinkBuilder {
    ...FlxAdsLinkBuilder
  }
}

fragment FlxAdsLinkBuilder on FlxAdsLinkBuilder {
  homeUrl
  pages
  sources {
    ...FlxAdsOption
  }
  mediums {
    ...FlxAdsOption
  }
}

fragment FlxAdsOption on FlxAdsOption {
  key
  label
}`},N={id:`19a468a8f6f5ffb5c6da168b2982608ae7d88d44e17d13e372769a1281a300ea`,name:`FlxAdsReport`,kind:`query`,plugin:`flx-ads`,document:`query FlxAdsReport($filter: FlxAdsFilterInput) {
  flxAdsReport(filter: $filter) {
    ...FlxAdsReport
  }
}

fragment FlxAdsOption on FlxAdsOption {
  key
  label
}

fragment FlxAdsRecentOrder on FlxAdsRecentOrder {
  orderId
  orderNumber
  editUrl
  paidAt {
    iso
    label
    relative
  }
  isDonation
  newPerson
  channel
  summary
  total {
    amount
    currency
    formatted
  }
}

fragment FlxAdsReport on FlxAdsReport {
  range
  from
  to
  fromLabel
  toLabel
  kind
  by
  byLabel
  dimensions {
    ...FlxAdsOption
  }
  channel
  channelLabel
  base
  totals {
    ...FlxAdsReportTotals
  }
  showSpendColumns
  rows {
    ...FlxAdsReportRow
  }
  recent {
    ...FlxAdsRecentOrder
  }
}

fragment FlxAdsReportRow on FlxAdsReportRow {
  key
  label
  channel
  channelLabel
  count
  amount {
    amount
    currency
    formatted
  }
  amounts {
    amount
    currency
    formatted
  }
  otherCurrency
  newCount
  share
  hasSpend
  spend {
    amount
    currency
    formatted
  }
  cpa {
    amount
    currency
    formatted
  }
  roas
  roasLevel
}

fragment FlxAdsReportTotals on FlxAdsReportTotals {
  count
  amount {
    amount
    currency
    formatted
  }
  adsCount
  adsAmount {
    amount
    currency
    formatted
  }
  adsPercent
  newCount
  mixed
  hasSpend
  spend {
    amount
    currency
    formatted
  }
  clicks
  roas
  spendIncome {
    amount
    currency
    formatted
  }
  spendCount
  spendNew
  cpa {
    amount
    currency
    formatted
  }
  cpn {
    amount
    currency
    formatted
  }
}`},P={id:`4d8b9511f7b03e83474289c5bc7ad01f1a223b20e72587dd16d1c9f2cb5f5c5f`,name:`FlxAdsSeasonAdd`,kind:`mutation`,plugin:`flx-ads`,document:`mutation FlxAdsSeasonAdd($input: FlxAdsSeasonAddInput!) {
  flxAdsSeasonAdd(input: $input) {
    ok
    errors {
      code
      message
      field
    }
  }
}`},F={id:`78a9c32a2cdfe9c5913dbb26ef15562d0b4ccd3a9415e2fe663a555a09d4b631`,name:`FlxAdsSeasonDelete`,kind:`mutation`,plugin:`flx-ads`,document:`mutation FlxAdsSeasonDelete($input: FlxAdsSeasonDeleteInput!) {
  flxAdsSeasonDelete(input: $input) {
    ok
    errors {
      code
      message
      field
    }
  }
}`},I={id:`dc07f0cade5a2084311ae381d5099ea62c1550aa997fcd471197ccba702f25b8`,name:`FlxAdsSeasons`,kind:`query`,plugin:`flx-ads`,document:`query FlxAdsSeasons {
  flxAdsSeasons {
    ...FlxAdsSeason
  }
}

fragment FlxAdsSeason on FlxAdsSeason {
  key
  id
  name
  start
  end
  startLabel
  endLabel
  approx
  custom
  state
  stateLabel
  tone
  days
  whenLabel
  hasLast
  last {
    ...FlxAdsSeasonLast
  }
  brief
}

fragment FlxAdsSeasonLast on FlxAdsSeasonLast {
  payments
  income {
    amount
    currency
    formatted
  }
  newCount
  spend {
    amount
    currency
    formatted
  }
  roas
}`},L={id:`c9356d278116835ba38b6650ff12d25e1e61e19d6fae07a5c67f5fc6a7e258dd`,name:`FlxAdsSendLog`,kind:`query`,plugin:`flx-ads`,document:`query FlxAdsSendLog {
  flxAdsSendLog {
    ...FlxAdsSendLog
  }
}

fragment FlxAdsLogRow on FlxAdsLogRow {
  id
  platform
  platformLabel
  orderId
  orderNumber
  editUrl
  value {
    amount
    currency
    formatted
  }
  status
  statusLabel
  reason
  attempts
  at {
    iso
    label
    relative
  }
  canRetry
}

fragment FlxAdsSendLog on FlxAdsSendLog {
  sent
  pending
  failed
  skipped
  rows {
    ...FlxAdsLogRow
  }
}`},R={id:`f249dbddc4f9f35a4d800d5b883d9f9b403621c899975f4afc4b8868c9f98f0b`,name:`FlxAdsSendRetry`,kind:`mutation`,plugin:`flx-ads`,document:`mutation FlxAdsSendRetry($input: FlxAdsSendRetryInput!) {
  flxAdsSendRetry(input: $input) {
    ok
    errors {
      code
      message
      field
    }
  }
}`},z={id:`79cffe4095d5387aec2dc85c9ee353e8d208749df66181b7062c27e869c1f3ab`,name:`FlxAdsSettings`,kind:`query`,plugin:`flx-ads`,document:`query FlxAdsSettings {
  flxAdsSettings {
    ...FlxAdsSettings
  }
}

fragment FlxAdsPlatformState on FlxAdsPlatformState {
  key
  label
  on
  ready
  canTest
  test {
    ...FlxAdsTest
  }
}

fragment FlxAdsSecret on FlxAdsSecret {
  set
  mask
  fromConfig
}

fragment FlxAdsSettings on FlxAdsSettings {
  metaOn
  metaPixel
  metaToken {
    ...FlxAdsSecret
  }
  metaTest
  metaAccount
  metaPage
  metaAdsToken {
    ...FlxAdsSecret
  }
  tiktokOn
  tiktokPixel
  tiktokToken {
    ...FlxAdsSecret
  }
  tiktokTest
  ga4On
  ga4Id
  ga4ThemeId
  ga4Secret {
    ...FlxAdsSecret
  }
  consent
  pii
  browser
  windowDays
  optRoas
  optMinSpend
  platforms {
    ...FlxAdsPlatformState
  }
}

fragment FlxAdsTest on FlxAdsTest {
  ok
  message
  at {
    iso
    label
    relative
  }
}`},B={id:`24a9e8646c7d2467c1f9ef0daf4c100a2a4df6971c33343e297b4ecf7582d281`,name:`FlxAdsSettingsSave`,kind:`mutation`,plugin:`flx-ads`,document:`mutation FlxAdsSettingsSave($input: FlxAdsSettingsSaveInput!) {
  flxAdsSettingsSave(input: $input) {
    settings {
      ...FlxAdsSettings
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAdsPlatformState on FlxAdsPlatformState {
  key
  label
  on
  ready
  canTest
  test {
    ...FlxAdsTest
  }
}

fragment FlxAdsSecret on FlxAdsSecret {
  set
  mask
  fromConfig
}

fragment FlxAdsSettings on FlxAdsSettings {
  metaOn
  metaPixel
  metaToken {
    ...FlxAdsSecret
  }
  metaTest
  metaAccount
  metaPage
  metaAdsToken {
    ...FlxAdsSecret
  }
  tiktokOn
  tiktokPixel
  tiktokToken {
    ...FlxAdsSecret
  }
  tiktokTest
  ga4On
  ga4Id
  ga4ThemeId
  ga4Secret {
    ...FlxAdsSecret
  }
  consent
  pii
  browser
  windowDays
  optRoas
  optMinSpend
  platforms {
    ...FlxAdsPlatformState
  }
}

fragment FlxAdsTest on FlxAdsTest {
  ok
  message
  at {
    iso
    label
    relative
  }
}`},V={id:`b7ca184a98d1ee03a35d28f0ff539562795c566ae0e48eec7bc07669e9363747`,name:`FlxAdsSpend`,kind:`query`,plugin:`flx-ads`,document:`query FlxAdsSpend($filter: FlxAdsFilterInput) {
  flxAdsSpend(filter: $filter) {
    ...FlxAdsSpendPage
  }
}

fragment FlxAdsManualSpend on FlxAdsManualSpend {
  id
  day
  dayLabel
  channel
  channelLabel
  campaign
  ad
  spend {
    amount
    currency
    formatted
  }
}

fragment FlxAdsMetaStatus on FlxAdsMetaStatus {
  ok
  at {
    iso
    label
    relative
  }
  message
  rows
  since
  until
  sinceLabel
  untilLabel
}

fragment FlxAdsOption on FlxAdsOption {
  key
  label
}

fragment FlxAdsSpendCampaign on FlxAdsSpendCampaign {
  name
  channel
  channelLabel
  spend {
    amount
    currency
    formatted
  }
}

fragment FlxAdsSpendPage on FlxAdsSpendPage {
  range
  from
  to
  base
  metaReady
  metaStatus {
    ...FlxAdsMetaStatus
  }
  campaigns {
    ...FlxAdsSpendCampaign
  }
  total {
    amount
    currency
    formatted
  }
  manual {
    ...FlxAdsManualSpend
  }
  channels {
    ...FlxAdsOption
  }
}`},H={id:`3bd3940ea9c4e06b7dbf33031290ab8d9e6ed4fec4b0be7297d064b37f525b0c`,name:`FlxAdsSpendAdd`,kind:`mutation`,plugin:`flx-ads`,document:`mutation FlxAdsSpendAdd($input: FlxAdsSpendAddInput!) {
  flxAdsSpendAdd(input: $input) {
    ok
    errors {
      code
      message
      field
    }
  }
}`},U={id:`4c7a66d6698c203e77643a5486d518bfaab14776558bfa6a7c67ec9a695c2768`,name:`FlxAdsSpendDelete`,kind:`mutation`,plugin:`flx-ads`,document:`mutation FlxAdsSpendDelete($input: FlxAdsSpendDeleteInput!) {
  flxAdsSpendDelete(input: $input) {
    ok
    errors {
      code
      message
      field
    }
  }
}`},W={id:`321a15204f3a2eeafee102500c9f05985fc678551b77b27bb41ef41ea67ca0c2`,name:`FlxAdsSpendSync`,kind:`mutation`,plugin:`flx-ads`,document:`mutation FlxAdsSpendSync($input: FlxAdsSpendSyncInput!) {
  flxAdsSpendSync(input: $input) {
    status {
      ...FlxAdsMetaStatus
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAdsMetaStatus on FlxAdsMetaStatus {
  ok
  at {
    iso
    label
    relative
  }
  message
  rows
  since
  until
  sinceLabel
  untilLabel
}`},G={id:`6402f8d915ab7a970d1096ef12af62931ed8c50029a1f5490a106a629e625e4b`,name:`FlxAdsStudio`,kind:`query`,plugin:`flx-ads`,document:`query FlxAdsStudio {
  flxAdsStudio {
    ...FlxAdsStudioPage
  }
}

fragment FlxAdsDraftRow on FlxAdsDraftRow {
  id
  name
  status
  statusLabel
  statusTone
  objective
  objectiveLabel
  dailyBudget {
    amount
    currency
    formatted
  }
  adsetCount
  adCount
  updated
  metaCampaignId
  error
}

fragment FlxAdsOption on FlxAdsOption {
  key
  label
}

fragment FlxAdsStudioPage on FlxAdsStudioPage {
  aiReady
  missing
  objectives {
    ...FlxAdsOption
  }
  ctas {
    ...FlxAdsOption
  }
  audiences {
    ...FlxAdsOption
  }
  drafts {
    ...FlxAdsDraftRow
  }
  siteUrl
}`},K={id:`7d8a60a058ce4b48e7047831db86f4ece1d4aa76a90a5598362e7ffdb1830669`,name:`FlxAdsSuggestionApply`,kind:`mutation`,plugin:`flx-ads`,document:`mutation FlxAdsSuggestionApply($input: FlxAdsSuggestionApplyInput!) {
  flxAdsSuggestionApply(input: $input) {
    ok
    errors {
      code
      message
      field
    }
  }
}`},q={id:`f69a419a23d70261401dc4bc190e759a71413b427c8c58e9e490e32502d1c49a`,name:`FlxAdsSuggestionDismiss`,kind:`mutation`,plugin:`flx-ads`,document:`mutation FlxAdsSuggestionDismiss($input: FlxAdsSuggestionDismissInput!) {
  flxAdsSuggestionDismiss(input: $input) {
    ok
    errors {
      code
      message
      field
    }
  }
}`},J={id:`0d11b8f455f8a16515111047721b1dfebd7b70f52034cc85ad2c98efdd781972`,name:`FlxAdsSuggestions`,kind:`query`,plugin:`flx-ads`,document:`query FlxAdsSuggestions {
  flxAdsSuggestions {
    ...FlxAdsSuggestionsPage
  }
}

fragment FlxAdsSuggestion on FlxAdsSuggestion {
  id
  type
  typeLabel
  tone
  created {
    iso
    label
    relative
  }
  name
  level
  context
  reason
  campaignId
  action {
    ...FlxAdsSuggestionAction
  }
  brief
  start
  end
  status
  statusLabel
  decided {
    iso
    label
    relative
  }
  who
  result
}

fragment FlxAdsSuggestionAction on FlxAdsSuggestionAction {
  field
  to
  confirm
  label
}

fragment FlxAdsSuggestionRun on FlxAdsSuggestionRun {
  at {
    iso
    label
    relative
  }
  ok
  message
  newCount
}

fragment FlxAdsSuggestionsPage on FlxAdsSuggestionsPage {
  metaReady
  run {
    ...FlxAdsSuggestionRun
  }
  targetRoas
  rulesText
  open {
    ...FlxAdsSuggestion
  }
  earlier {
    ...FlxAdsSuggestion
  }
}`},Y={id:`3311e69615d4f9a6891a6a199712bac121e9397e58daee03f7e4935d5caec43d`,name:`FlxAdsSuggestionsRefresh`,kind:`mutation`,plugin:`flx-ads`,document:`mutation FlxAdsSuggestionsRefresh($input: FlxAdsSuggestionsRefreshInput!) {
  flxAdsSuggestionsRefresh(input: $input) {
    newCount
    errors {
      code
      message
      field
    }
  }
}`},X={id:`e89bbd8ee4c7bf09dcfb37612cbe5859fc64666e6e91b3d6ac45fe9826e684aa`,name:`FlxAdsValue`,kind:`query`,plugin:`flx-ads`,document:`query FlxAdsValue($filter: FlxAdsFilterInput) {
  flxAdsValue(filter: $filter) {
    ...FlxAdsValuePage
  }
}

fragment FlxAdsCohortRow on FlxAdsCohortRow {
  month
  label
  newCount
  cells {
    amount
    currency
    formatted
  }
}

fragment FlxAdsValuePage on FlxAdsValuePage {
  range
  from
  to
  kind
  by
  base
  totals {
    ...FlxAdsValueTotals
  }
  rows {
    ...FlxAdsValueRow
  }
  cohortMonths
  cohort {
    ...FlxAdsCohortRow
  }
}

fragment FlxAdsValueRow on FlxAdsValueRow {
  key
  label
  channel
  channelLabel
  newCount
  first {
    amount
    currency
    formatted
  }
  ltv90 {
    amount
    currency
    formatted
  }
  ltv {
    amount
    currency
    formatted
  }
  avg {
    amount
    currency
    formatted
  }
  rate
  hasSpend
  spend {
    amount
    currency
    formatted
  }
  cac {
    amount
    currency
    formatted
  }
  ratio
  roasLevel
  payback
}

fragment FlxAdsValueTotals on FlxAdsValueTotals {
  newCount
  adsNew
  adsAvg {
    amount
    currency
    formatted
  }
  cac {
    amount
    currency
    formatted
  }
  spend {
    amount
    currency
    formatted
  }
  ratio
  rate
}`},Z={id:`6d130e09eecfd7058aed48ff1e920186a016d4213b6a6db97977b95cd0eadc09`,name:`FlxAiApprovalDecide`,kind:`mutation`,plugin:`flx-ai`,document:`mutation FlxAiApprovalDecide($input: FlxAiApprovalDecideInput!) {
  flxAiApprovalDecide(input: $input) {
    state
    queue {
      ...FlxAiApprovalQueueFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAiApprovalQueueFields on FlxAiApprovalQueue {
  count
  items {
    chatId
    chatTitle
    callId
    tool
    title
    args
    note
    time {
      timestamp
      label
    }
    taskId
    taskTitle
  }
  changes {
    id
    title
    chatId
    taskId
    taskTitle
    created {
      timestamp
      label
    }
    files {
      path
      op
      add
      del
    }
  }
}`},Q={id:`c094dd97296a5f7fae585f6813e3e91ba9655b8eebc116746747db54c0c4a842`,name:`FlxAiApprovals`,kind:`query`,plugin:`flx-ai`,document:`query FlxAiApprovals {
  flxAiApprovals {
    ...FlxAiApprovalQueueFields
  }
}

fragment FlxAiApprovalQueueFields on FlxAiApprovalQueue {
  count
  items {
    chatId
    chatTitle
    callId
    tool
    title
    args
    note
    time {
      timestamp
      label
    }
    taskId
    taskTitle
  }
  changes {
    id
    title
    chatId
    taskId
    taskTitle
    created {
      timestamp
      label
    }
    files {
      path
      op
      add
      del
    }
  }
}`},$={id:`2ce74187ffc690342b4345a3cde10aefb9efc6e12ea495d8531228dc9647e8fe`,name:`FlxAiBilling`,kind:`query`,plugin:`flx-ai`,document:`query FlxAiBilling($month: String) {
  flxAiBudget {
    ...FlxAiBudgetRow
  }
  flxAiBilling(month: $month) {
    month
    csvUrl
    report {
      ...FlxAiReportFields
    }
    months {
      month
      label
      cost
      saved
      calls
    }
    credits {
      checked {
        timestamp
        label
      }
      usage
      limit
      remaining
      credits
    }
  }
}

fragment FlxAiBreakdownFields on FlxAiBreakdownRow {
  key
  label
  calls
  tools
  cost
  fullCost
  inTokens
  outTokens
  cacheRead
  modelMs
  toolMs
  errors
  partial
}

fragment FlxAiBudgetRow on FlxAiBudgetPeriod {
  key
  label
  limit
  spent
  pct
  over
  resets {
    timestamp
    label
  }
}

fragment FlxAiReportFields on FlxAiReport {
  from {
    timestamp
    label
  }
  to {
    timestamp
    label
  }
  totals {
    calls
    tools
    inTokens
    outTokens
    cacheRead
    cacheWrite
    cost
    fullCost
    saved
    modelMs
    toolMs
    errors
  }
  daily {
    date
    cost
    inTokens
    outTokens
    cacheRead
    modelMs
    toolMs
    calls
    tools
    errors
  }
  bySource {
    ...FlxAiBreakdownFields
  }
  byModel {
    ...FlxAiBreakdownFields
  }
  byPurpose {
    ...FlxAiBreakdownFields
  }
  byTool {
    key
    label
    source
    calls
    avgMs
    maxMs
    totalMs
    errors
  }
  byProvider {
    ...FlxAiBreakdownFields
  }
}`},ee={id:`b3a750b6fd0443498787e2f4e0d3d13b90d91b045d92cac228b455185e51effd`,name:`FlxAiBrand`,kind:`query`,plugin:`flx-ai`,document:`query FlxAiBrand {
  flxAiBrand {
    ...FlxAiBrandFields
  }
}

fragment FlxAiBrandFields on FlxAiBrand {
  name
  tagline
  website
  phone
  handle
  colorPrimary
  colorAccent
  colorDark
  colorLight
  logoId
  logoUrl
  logoLightId
  logoLightUrl
  partnerIds
  partnerUrls
  notes
  defaultName
  defaultTagline
  defaultWebsite
  docs {
    name
    content
  }
  themePalette {
    slug
    name
    color
  }
}`},te={id:`da632a2d2612577c5ac2b5f6dab4e8bf8aca22f001cff20cdb512cada14694a7`,name:`FlxAiBrandSave`,kind:`mutation`,plugin:`flx-ai`,document:`mutation FlxAiBrandSave($input: FlxAiBrandSaveInput!) {
  flxAiBrandSave(input: $input) {
    brand {
      ...FlxAiBrandFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAiBrandFields on FlxAiBrand {
  name
  tagline
  website
  phone
  handle
  colorPrimary
  colorAccent
  colorDark
  colorLight
  logoId
  logoUrl
  logoLightId
  logoLightUrl
  partnerIds
  partnerUrls
  notes
  defaultName
  defaultTagline
  defaultWebsite
  docs {
    name
    content
  }
  themePalette {
    slug
    name
    color
  }
}`},ne={id:`fd799eb314797b602e77f1fee7607668d0d0f868cf45d58fd8f39ffdb0f933a2`,name:`FlxAiChangeDecide`,kind:`mutation`,plugin:`flx-ai`,document:`mutation FlxAiChangeDecide($input: FlxAiChangeDecideInput!) {
  flxAiChangeDecide(input: $input) {
    queue {
      ...FlxAiApprovalQueueFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAiApprovalQueueFields on FlxAiApprovalQueue {
  count
  items {
    chatId
    chatTitle
    callId
    tool
    title
    args
    note
    time {
      timestamp
      label
    }
    taskId
    taskTitle
  }
  changes {
    id
    title
    chatId
    taskId
    taskTitle
    created {
      timestamp
      label
    }
    files {
      path
      op
      add
      del
    }
  }
}`},re={id:`54302d7cfd5c4d9f53601034c11816dce8c32f05881e3e21189bdc37238338fd`,name:`FlxAiChat`,kind:`query`,plugin:`flx-ai`,document:`query FlxAiChat($id: Int!) {
  flxAiChat(id: $id) {
    model
    total
    summary {
      ...FlxAiChatSummaryFields
    }
    messages {
      index
      role
      text
      tool
      ok
      error
      tools
      time {
        timestamp
        label
      }
    }
  }
}

fragment FlxAiChatSummaryFields on FlxAiChatSummary {
  id
  title
  archived
  status
  snippet
  task
  updated {
    timestamp
    label
    relative
  }
}`},ie={id:`924cf78a19de6841a211e2205ad29b95fb1a6cb841afa5285fa321722a3b2b14`,name:`FlxAiChatDelete`,kind:`mutation`,plugin:`flx-ai`,document:`mutation FlxAiChatDelete($input: FlxAiChatDeleteInput!) {
  flxAiChatDelete(input: $input) {
    deleted
    errors {
      code
      message
      field
    }
  }
}`},ae={id:`9fe03653b92ecde2869570d83b5970a3ae8716bfec173d7030aba5c85e7c2f19`,name:`FlxAiChats`,kind:`query`,plugin:`flx-ai`,document:`query FlxAiChats($q: String, $archived: Int, $limit: Int, $offset: Int) {
  flxAiChats(q: $q, archived: $archived, limit: $limit, offset: $offset) {
    hasMore
    items {
      ...FlxAiChatSummaryFields
    }
  }
}

fragment FlxAiChatSummaryFields on FlxAiChatSummary {
  id
  title
  archived
  status
  snippet
  task
  updated {
    timestamp
    label
    relative
  }
}`},oe={id:`4319c748d7d5f857b60e935a2bd00d4fe9e83a7443bc0cf439d8cb926d04b429`,name:`FlxAiChatUpdate`,kind:`mutation`,plugin:`flx-ai`,document:`mutation FlxAiChatUpdate($input: FlxAiChatUpdateInput!) {
  flxAiChatUpdate(input: $input) {
    chat {
      ...FlxAiChatSummaryFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAiChatSummaryFields on FlxAiChatSummary {
  id
  title
  archived
  status
  snippet
  task
  updated {
    timestamp
    label
    relative
  }
}`},se={id:`c584fcb50fda45269d3a90fa9de3e103387b2ac5e43fac141cded87bfad1e27b`,name:`FlxAiConnectionDelete`,kind:`mutation`,plugin:`flx-ai`,document:`mutation FlxAiConnectionDelete($input: FlxAiConnectionDeleteInput!) {
  flxAiConnectionDelete(input: $input) {
    deleted
    errors {
      code
      message
      field
    }
  }
}`},ce={id:`39852a224f2180bcf910ea090988691e4000f622a8c247d1ce2a75441d414d79`,name:`FlxAiConnectionPermissions`,kind:`mutation`,plugin:`flx-ai`,document:`mutation FlxAiConnectionPermissions($input: FlxAiConnectionPermissionsInput!) {
  flxAiConnectionPermissions(input: $input) {
    connection {
      ...FlxAiConnectionFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAiConnectionFields on FlxAiConnection {
  id
  name
  url
  auth
  header
  scope
  ownerId
  ownerLogin
  roles
  enabled
  editable
  hasSecret
  clientId
  hasClientSecret
  signedIn
  serverName
  serverVersion
  serverProtocol
  checked {
    timestamp
    label
  }
  error
  status
  prefix
  toolsOn
  tools {
    name
    toolName
    title
    description
    readonly
    destructive
    permission
  }
}`},le={id:`be1ebb411a3c87ae6a095d86587c7615125f12ac4bf5e678f37d40046c5e9622`,name:`FlxAiConnectionRefresh`,kind:`mutation`,plugin:`flx-ai`,document:`mutation FlxAiConnectionRefresh($input: FlxAiConnectionRefreshInput!) {
  flxAiConnectionRefresh(input: $input) {
    connection {
      ...FlxAiConnectionFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAiConnectionFields on FlxAiConnection {
  id
  name
  url
  auth
  header
  scope
  ownerId
  ownerLogin
  roles
  enabled
  editable
  hasSecret
  clientId
  hasClientSecret
  signedIn
  serverName
  serverVersion
  serverProtocol
  checked {
    timestamp
    label
  }
  error
  status
  prefix
  toolsOn
  tools {
    name
    toolName
    title
    description
    readonly
    destructive
    permission
  }
}`},ue={id:`19d7d049543a095326161e79e4304c65afc3dd52749dae9f123ae489315439e9`,name:`FlxAiConnections`,kind:`query`,plugin:`flx-ai`,document:`query FlxAiConnections {
  flxAiConnections {
    callbackUrl
    roles {
      id
      label
    }
    connections {
      ...FlxAiConnectionFields
    }
  }
}

fragment FlxAiConnectionFields on FlxAiConnection {
  id
  name
  url
  auth
  header
  scope
  ownerId
  ownerLogin
  roles
  enabled
  editable
  hasSecret
  clientId
  hasClientSecret
  signedIn
  serverName
  serverVersion
  serverProtocol
  checked {
    timestamp
    label
  }
  error
  status
  prefix
  toolsOn
  tools {
    name
    toolName
    title
    description
    readonly
    destructive
    permission
  }
}`},de={id:`d08c9aeabac78f5a9134006e481bf4d5630b50827c0554077d9b4aa9c11ced72`,name:`FlxAiConnectionSave`,kind:`mutation`,plugin:`flx-ai`,document:`mutation FlxAiConnectionSave($input: FlxAiConnectionSaveInput!) {
  flxAiConnectionSave(input: $input) {
    connection {
      ...FlxAiConnectionFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAiConnectionFields on FlxAiConnection {
  id
  name
  url
  auth
  header
  scope
  ownerId
  ownerLogin
  roles
  enabled
  editable
  hasSecret
  clientId
  hasClientSecret
  signedIn
  serverName
  serverVersion
  serverProtocol
  checked {
    timestamp
    label
  }
  error
  status
  prefix
  toolsOn
  tools {
    name
    toolName
    title
    description
    readonly
    destructive
    permission
  }
}`},fe={id:`fec0e46a5655ac1d54df6a74c7d278d9c2f6cb55589b8ac91de909d6e13060d1`,name:`FlxAiConnectionSignIn`,kind:`mutation`,plugin:`flx-ai`,document:`mutation FlxAiConnectionSignIn($input: FlxAiConnectionSignInInput!) {
  flxAiConnectionSignIn(input: $input) {
    url
    errors {
      code
      message
      field
    }
  }
}`},pe={id:`a68c54ea203579ba00071037f70a0a24d7d6c1e0d759d854afc7c26683ce66f1`,name:`FlxAiConnectionSignOut`,kind:`mutation`,plugin:`flx-ai`,document:`mutation FlxAiConnectionSignOut($input: FlxAiConnectionSignOutInput!) {
  flxAiConnectionSignOut(input: $input) {
    connection {
      ...FlxAiConnectionFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAiConnectionFields on FlxAiConnection {
  id
  name
  url
  auth
  header
  scope
  ownerId
  ownerLogin
  roles
  enabled
  editable
  hasSecret
  clientId
  hasClientSecret
  signedIn
  serverName
  serverVersion
  serverProtocol
  checked {
    timestamp
    label
  }
  error
  status
  prefix
  toolsOn
  tools {
    name
    toolName
    title
    description
    readonly
    destructive
    permission
  }
}`},me={id:`ecfbbe459dc33b5d5788763a9b369b151e2c6fb1b03dcffe9f31e1fa29785ab3`,name:`FlxAiCreditsRefresh`,kind:`mutation`,plugin:`flx-ai`,document:`mutation FlxAiCreditsRefresh {
  flxAiCreditsRefresh(input: {  }) {
    credits {
      checked {
        timestamp
        label
      }
      usage
      limit
      remaining
      credits
    }
    errors {
      code
      message
      field
    }
  }
}`},he={id:`580801a095e875c9d47b645c9cb73f0f6fdb1846df5ad9d786d2efa129e9a5c8`,name:`FlxAiLogBody`,kind:`query`,plugin:`flx-ai`,document:`query FlxAiLogBody($id: Int!) {
  flxAiLogBody(id: $id) {
    logId
    request {
      role
      text
    }
    reply
    toolCalls
    error
  }
}`},ge={id:`eebe6c676c9d99c5200a53263539c163c3c4f838ca7e6fe125ce4b190711d0b5`,name:`FlxAiLogs`,kind:`query`,plugin:`flx-ai`,document:`query FlxAiLogs($first: Int = 50, $after: String, $days: Int = 7, $kind: FlxAiLogKind, $source: String, $errorsOnly: Boolean = false) {
  flxAiLogs(
    first: $first
    after: $after
    days: $days
    kind: $kind
    source: $source
    errorsOnly: $errorsOnly
  ) {
    nodes {
      ...FlxAiLogRowFields
    }
    pageInfo {
      hasNextPage
      endCursor
    }
    totalCount
  }
  flxAiLogSources {
    id
    label
  }
}

fragment FlxAiLogRowFields on FlxAiLog {
  databaseId
  time {
    timestamp
    label
  }
  kind
  source
  sourceLabel
  purpose
  purposeLabel
  chatId
  userId
  userName
  provider
  model
  modelLabel
  tool
  inTokens
  outTokens
  cacheRead
  cacheWrite
  cost
  estimated
  ms
  ok
  error
  errorLabel
  hasBody
}`},_e={id:`260f5986cb85f04bab258711264790f696601d549e356726f15b2dc3f3e7579e`,name:`FlxAiMcp`,kind:`query`,plugin:`flx-ai`,document:`query FlxAiMcp {
  flxAiMcp {
    ...FlxAiMcpOverviewFields
  }
}

fragment FlxAiMcpOverviewFields on FlxAiMcpOverview {
  server {
    enabled
    oauth
    oauthActive
    legacy
    url
    restUrl
    toolCount
    rolesUrl
  }
  keys {
    id
    name
    type
    hint
    userId
    userLogin
    canUse
    tools
    created {
      timestamp
      label
    }
    lastUsed {
      timestamp
      label
    }
  }
  choices {
    name
    title
    readonly
  }
  log {
    time {
      timestamp
      label
    }
    userLogin
    tool
    target
    ok
  }
}`},ve={id:`f97f6605a6fa484382293f98d1469ce8edcb3dce4278728593da69f09438acba`,name:`FlxAiMcpKeyCreate`,kind:`mutation`,plugin:`flx-ai`,document:`mutation FlxAiMcpKeyCreate($input: FlxAiMcpKeyCreateInput!) {
  flxAiMcpKeyCreate(input: $input) {
    key
    overview {
      ...FlxAiMcpOverviewFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAiMcpOverviewFields on FlxAiMcpOverview {
  server {
    enabled
    oauth
    oauthActive
    legacy
    url
    restUrl
    toolCount
    rolesUrl
  }
  keys {
    id
    name
    type
    hint
    userId
    userLogin
    canUse
    tools
    created {
      timestamp
      label
    }
    lastUsed {
      timestamp
      label
    }
  }
  choices {
    name
    title
    readonly
  }
  log {
    time {
      timestamp
      label
    }
    userLogin
    tool
    target
    ok
  }
}`},ye={id:`8813b1716185294ae6ba81f92817bdc89453f604190bc64b887cce9b3eb46e2c`,name:`FlxAiMcpKeyRevoke`,kind:`mutation`,plugin:`flx-ai`,document:`mutation FlxAiMcpKeyRevoke($input: FlxAiMcpKeyRevokeInput!) {
  flxAiMcpKeyRevoke(input: $input) {
    overview {
      ...FlxAiMcpOverviewFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAiMcpOverviewFields on FlxAiMcpOverview {
  server {
    enabled
    oauth
    oauthActive
    legacy
    url
    restUrl
    toolCount
    rolesUrl
  }
  keys {
    id
    name
    type
    hint
    userId
    userLogin
    canUse
    tools
    created {
      timestamp
      label
    }
    lastUsed {
      timestamp
      label
    }
  }
  choices {
    name
    title
    readonly
  }
  log {
    time {
      timestamp
      label
    }
    userLogin
    tool
    target
    ok
  }
}`},be={id:`0ae41a85219ce4680c23392ebfeae7e05876d73a907aca2e57384f8b43c1dfb8`,name:`FlxAiMcpServerUpdate`,kind:`mutation`,plugin:`flx-ai`,document:`mutation FlxAiMcpServerUpdate($input: FlxAiMcpServerUpdateInput!) {
  flxAiMcpServerUpdate(input: $input) {
    overview {
      ...FlxAiMcpOverviewFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAiMcpOverviewFields on FlxAiMcpOverview {
  server {
    enabled
    oauth
    oauthActive
    legacy
    url
    restUrl
    toolCount
    rolesUrl
  }
  keys {
    id
    name
    type
    hint
    userId
    userLogin
    canUse
    tools
    created {
      timestamp
      label
    }
    lastUsed {
      timestamp
      label
    }
  }
  choices {
    name
    title
    readonly
  }
  log {
    time {
      timestamp
      label
    }
    userLogin
    tool
    target
    ok
  }
}`},xe={id:`ca6dc8ad4a997533257ffb1be1de3b6e892908b13ebd29cf8132953a97a62a87`,name:`FlxAiModels`,kind:`query`,plugin:`flx-ai`,document:`query FlxAiModels($search: String, $first: Int = 50) {
  flxAiModels(search: $search, first: $first) {
    id
    name
    family
    provider
    context
    priceIn
    priceOut
    tools
    vision
    thinking
  }
}`},Se={id:`26493d21bc4cbbc74a727b78e026b640105e8157477eefcbfb36f7ba46caa432`,name:`FlxAiModelTest`,kind:`mutation`,plugin:`flx-ai`,document:`mutation FlxAiModelTest($input: FlxAiModelTestInput!) {
  flxAiModelTest(input: $input) {
    result {
      text
      ms
    }
    errors {
      code
      message
      field
    }
  }
}`},Ce={id:`15e31a8a8d1b6727386c31836f34ee94c07aef6dea8e977d488b497e470c2f74`,name:`FlxAiOverview`,kind:`query`,plugin:`flx-ai`,document:`query FlxAiOverview($days: Int = 30, $source: String) {
  flxAiBudget {
    ...FlxAiBudgetRow
  }
  flxAiReport(days: $days, source: $source) {
    ...FlxAiReportFields
  }
  flxAiLogSources {
    id
    label
  }
  flxAiSecrets {
    name
    configured
  }
  flxAiSettingsOptions {
    providersReady
  }
}

fragment FlxAiBreakdownFields on FlxAiBreakdownRow {
  key
  label
  calls
  tools
  cost
  fullCost
  inTokens
  outTokens
  cacheRead
  modelMs
  toolMs
  errors
  partial
}

fragment FlxAiBudgetRow on FlxAiBudgetPeriod {
  key
  label
  limit
  spent
  pct
  over
  resets {
    timestamp
    label
  }
}

fragment FlxAiReportFields on FlxAiReport {
  from {
    timestamp
    label
  }
  to {
    timestamp
    label
  }
  totals {
    calls
    tools
    inTokens
    outTokens
    cacheRead
    cacheWrite
    cost
    fullCost
    saved
    modelMs
    toolMs
    errors
  }
  daily {
    date
    cost
    inTokens
    outTokens
    cacheRead
    modelMs
    toolMs
    calls
    tools
    errors
  }
  bySource {
    ...FlxAiBreakdownFields
  }
  byModel {
    ...FlxAiBreakdownFields
  }
  byPurpose {
    ...FlxAiBreakdownFields
  }
  byTool {
    key
    label
    source
    calls
    avgMs
    maxMs
    totalMs
    errors
  }
  byProvider {
    ...FlxAiBreakdownFields
  }
}`},we={id:`97cc803140314bc8487bb7b36e05aa5709b31e5727793e322f8fb0a42a63077c`,name:`FlxAiRecipients`,kind:`query`,plugin:`flx-ai`,document:`query FlxAiRecipients($search: String) {
  flxAiRecipients(search: $search) {
    channels {
      email
      sms
      whatsapp
    }
    items {
      ...FlxAiRecipientFields
    }
  }
}

fragment FlxAiRecipientFields on FlxAiRecipient {
  kind
  id
  name
  email
  phone
  jid
  sub
  channels
}`},Te={id:`6b7262310f5715f6eaf6d3d7d1864540ba7597a648899ddce2cda734997e1e95`,name:`FlxAiRenderTest`,kind:`mutation`,plugin:`flx-ai`,document:`mutation FlxAiRenderTest($input: FlxAiRenderTestInput!) {
  flxAiRenderTest(input: $input) {
    result {
      via
      ms
      image
    }
    errors {
      code
      message
      field
    }
  }
}`},Ee={id:`b95d53fba5750d23f3eed72b879b64bc0ae9afa55b39cf123727b51b39ec1e9d`,name:`FlxAiSettingsScreen`,kind:`query`,plugin:`flx-ai`,document:`query FlxAiSettingsScreen {
  flxAiSettings {
    ...FlxAiSettingsFields
  }
  flxAiSecrets {
    ...FlxAiSecretFields
  }
  flxAiSettingsOptions {
    roles {
      id
      label
    }
    webProviders {
      id
      label
    }
    mediaModels {
      id
      label
      kind
      routes
      auto
    }
    mediaProviders {
      id
      label
    }
    defaultModel
    renderer
    webMonthCount
    providersReady
    cloud {
      on
      active
      basic
      monthly
      used
      bonus
      left
      siteUsed
      resets
      buyUrl
      defaultModel
    }
  }
}

fragment FlxAiSecretFields on FlxAiSecret {
  name
  group
  label
  help
  configured
  hint
  fromConfig
}

fragment FlxAiSettingsFields on FlxAiSettings {
  anthropicWorkspace
  model
  chatModel
  titleModel
  sourceModels {
    source
    label
    model
  }
  cache
  effort
  thinking
  limitDay
  limitWeek
  limitMonth
  limitAction
  limitWarnPct
  limitNotify
  chatRoles
  chatAdmin
  chatFront
  chatMode
  chatMaxRounds
  chatHistory
  chatInstructions
  chatWidgets
  cloudAi
  mediaImageModel
  mediaVideoModel
  mediaDays
  imageToolOn
  webOn
  webFetchOn
  shellOn
  webProvider
  webSearchMonth
  webSearchCost
  renderUrl
  renderUser
  utilitiesUrl
  renderWidth
  renderHeight
  renderScale
  logDays
  logBodies
  logBodyDays
  deleteData
}`},De={id:`4b68c317b023d5c65a8e43ea0fcfd2d43bed0f53eda8450b17bebf5b0853d0a3`,name:`FlxAiSettingsUpdate`,kind:`mutation`,plugin:`flx-ai`,document:`mutation FlxAiSettingsUpdate($input: FlxAiSettingsUpdateInput!) {
  flxAiSettingsUpdate(input: $input) {
    settings {
      ...FlxAiSettingsFields
    }
    secrets {
      ...FlxAiSecretFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAiSecretFields on FlxAiSecret {
  name
  group
  label
  help
  configured
  hint
  fromConfig
}

fragment FlxAiSettingsFields on FlxAiSettings {
  anthropicWorkspace
  model
  chatModel
  titleModel
  sourceModels {
    source
    label
    model
  }
  cache
  effort
  thinking
  limitDay
  limitWeek
  limitMonth
  limitAction
  limitWarnPct
  limitNotify
  chatRoles
  chatAdmin
  chatFront
  chatMode
  chatMaxRounds
  chatHistory
  chatInstructions
  chatWidgets
  cloudAi
  mediaImageModel
  mediaVideoModel
  mediaDays
  imageToolOn
  webOn
  webFetchOn
  shellOn
  webProvider
  webSearchMonth
  webSearchCost
  renderUrl
  renderUser
  utilitiesUrl
  renderWidth
  renderHeight
  renderScale
  logDays
  logBodies
  logBodyDays
  deleteData
}`},Oe={id:`0487ce458b717192e900f7caef75ddca5d4567a5a6e50fcc2cdff15b640f9bc7`,name:`FlxAiSkill`,kind:`query`,plugin:`flx-ai`,document:`query FlxAiSkill($slug: String!) {
  flxAiSkill(slug: $slug) {
    ...FlxAiSkillDetailFields
  }
}

fragment FlxAiSkillDetailFields on FlxAiSkillDetail {
  skill {
    ...FlxAiSkillFields
  }
  body
  tools
  license
  compatibility
  example
  toolNames
  files {
    path
    size
    downloadUrl
  }
  evals {
    triggers {
      query
      shouldTrigger
    }
    cases {
      id
      prompt
      expectations
    }
  }
  results {
    trigger {
      ts {
        timestamp
        label
      }
      model
      hits
      total
      rate
      cost
      partial
      rows {
        query
        shouldTrigger
        triggered
        picked
      }
    }
    functional {
      ts {
        timestamp
        label
      }
      id
      prompt
      note
      judgeCost
      with {
        ...FlxAiSkillSideFields
      }
      without {
        ...FlxAiSkillSideFields
      }
      checks {
        text
        with
        without
      }
    }
  }
}

fragment FlxAiSkillFields on FlxAiSkill {
  slug
  name
  description
  version
  status
  bundled
  source
  changed
  saved
  fileCount
  hasScripts
  tasks
  exportUrl
}

fragment FlxAiSkillSideFields on FlxAiSkillSide {
  passed
  total
  in
  out
  cost
  ms
  output
}`},ke={id:`e09f255e7a9396b3fc199130ff80d8fe83b8d433c238f9979b9f8698ba8ee13d`,name:`FlxAiSkillDelete`,kind:`mutation`,plugin:`flx-ai`,document:`mutation FlxAiSkillDelete($input: FlxAiSkillDeleteInput!) {
  flxAiSkillDelete(input: $input) {
    deleted
    errors {
      code
      message
      field
    }
  }
}`},Ae={id:`372eef6b1c9464e87ea02994b5fda77f806be1bf15e9b6910fe555ec19080362`,name:`FlxAiSkillEvalsSave`,kind:`mutation`,plugin:`flx-ai`,document:`mutation FlxAiSkillEvalsSave($input: FlxAiSkillEvalsSaveInput!) {
  flxAiSkillEvalsSave(input: $input) {
    skill {
      ...FlxAiSkillDetailFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAiSkillDetailFields on FlxAiSkillDetail {
  skill {
    ...FlxAiSkillFields
  }
  body
  tools
  license
  compatibility
  example
  toolNames
  files {
    path
    size
    downloadUrl
  }
  evals {
    triggers {
      query
      shouldTrigger
    }
    cases {
      id
      prompt
      expectations
    }
  }
  results {
    trigger {
      ts {
        timestamp
        label
      }
      model
      hits
      total
      rate
      cost
      partial
      rows {
        query
        shouldTrigger
        triggered
        picked
      }
    }
    functional {
      ts {
        timestamp
        label
      }
      id
      prompt
      note
      judgeCost
      with {
        ...FlxAiSkillSideFields
      }
      without {
        ...FlxAiSkillSideFields
      }
      checks {
        text
        with
        without
      }
    }
  }
}

fragment FlxAiSkillFields on FlxAiSkill {
  slug
  name
  description
  version
  status
  bundled
  source
  changed
  saved
  fileCount
  hasScripts
  tasks
  exportUrl
}

fragment FlxAiSkillSideFields on FlxAiSkillSide {
  passed
  total
  in
  out
  cost
  ms
  output
}`},je={id:`a6a472f970cb6325218460eaec9caffcc51c157174dbcb64dd6031019f2e07b7`,name:`FlxAiSkillFile`,kind:`query`,plugin:`flx-ai`,document:`query FlxAiSkillFile($slug: String!, $path: String!) {
  flxAiSkillFile(slug: $slug, path: $path) {
    path
    size
    text
    content
    note
  }
}`},Me={id:`d373e520e30964f085df84a2ea0884ff1454c19bb21f4fba45a02b72ddf170c5`,name:`FlxAiSkillFileDelete`,kind:`mutation`,plugin:`flx-ai`,document:`mutation FlxAiSkillFileDelete($input: FlxAiSkillFileDeleteInput!) {
  flxAiSkillFileDelete(input: $input) {
    skill {
      ...FlxAiSkillDetailFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAiSkillDetailFields on FlxAiSkillDetail {
  skill {
    ...FlxAiSkillFields
  }
  body
  tools
  license
  compatibility
  example
  toolNames
  files {
    path
    size
    downloadUrl
  }
  evals {
    triggers {
      query
      shouldTrigger
    }
    cases {
      id
      prompt
      expectations
    }
  }
  results {
    trigger {
      ts {
        timestamp
        label
      }
      model
      hits
      total
      rate
      cost
      partial
      rows {
        query
        shouldTrigger
        triggered
        picked
      }
    }
    functional {
      ts {
        timestamp
        label
      }
      id
      prompt
      note
      judgeCost
      with {
        ...FlxAiSkillSideFields
      }
      without {
        ...FlxAiSkillSideFields
      }
      checks {
        text
        with
        without
      }
    }
  }
}

fragment FlxAiSkillFields on FlxAiSkill {
  slug
  name
  description
  version
  status
  bundled
  source
  changed
  saved
  fileCount
  hasScripts
  tasks
  exportUrl
}

fragment FlxAiSkillSideFields on FlxAiSkillSide {
  passed
  total
  in
  out
  cost
  ms
  output
}`},Ne={id:`09c37d0e71eb7657215d6bc698bc8d2db1029394076b3d229df3c9bbd790fe20`,name:`FlxAiSkillFileSave`,kind:`mutation`,plugin:`flx-ai`,document:`mutation FlxAiSkillFileSave($input: FlxAiSkillFileSaveInput!) {
  flxAiSkillFileSave(input: $input) {
    skill {
      ...FlxAiSkillDetailFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAiSkillDetailFields on FlxAiSkillDetail {
  skill {
    ...FlxAiSkillFields
  }
  body
  tools
  license
  compatibility
  example
  toolNames
  files {
    path
    size
    downloadUrl
  }
  evals {
    triggers {
      query
      shouldTrigger
    }
    cases {
      id
      prompt
      expectations
    }
  }
  results {
    trigger {
      ts {
        timestamp
        label
      }
      model
      hits
      total
      rate
      cost
      partial
      rows {
        query
        shouldTrigger
        triggered
        picked
      }
    }
    functional {
      ts {
        timestamp
        label
      }
      id
      prompt
      note
      judgeCost
      with {
        ...FlxAiSkillSideFields
      }
      without {
        ...FlxAiSkillSideFields
      }
      checks {
        text
        with
        without
      }
    }
  }
}

fragment FlxAiSkillFields on FlxAiSkill {
  slug
  name
  description
  version
  status
  bundled
  source
  changed
  saved
  fileCount
  hasScripts
  tasks
  exportUrl
}

fragment FlxAiSkillSideFields on FlxAiSkillSide {
  passed
  total
  in
  out
  cost
  ms
  output
}`},Pe={id:`ebd8574ac829b2962c165a2746255c9f5ce6cf1e021e1ff970e262bc4da2d3a7`,name:`FlxAiSkillFileUpload`,kind:`mutation`,plugin:`flx-ai`,document:`mutation FlxAiSkillFileUpload($input: FlxAiSkillFileUploadInput!) {
  flxAiSkillFileUpload(input: $input) {
    skill {
      ...FlxAiSkillDetailFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAiSkillDetailFields on FlxAiSkillDetail {
  skill {
    ...FlxAiSkillFields
  }
  body
  tools
  license
  compatibility
  example
  toolNames
  files {
    path
    size
    downloadUrl
  }
  evals {
    triggers {
      query
      shouldTrigger
    }
    cases {
      id
      prompt
      expectations
    }
  }
  results {
    trigger {
      ts {
        timestamp
        label
      }
      model
      hits
      total
      rate
      cost
      partial
      rows {
        query
        shouldTrigger
        triggered
        picked
      }
    }
    functional {
      ts {
        timestamp
        label
      }
      id
      prompt
      note
      judgeCost
      with {
        ...FlxAiSkillSideFields
      }
      without {
        ...FlxAiSkillSideFields
      }
      checks {
        text
        with
        without
      }
    }
  }
}

fragment FlxAiSkillFields on FlxAiSkill {
  slug
  name
  description
  version
  status
  bundled
  source
  changed
  saved
  fileCount
  hasScripts
  tasks
  exportUrl
}

fragment FlxAiSkillSideFields on FlxAiSkillSide {
  passed
  total
  in
  out
  cost
  ms
  output
}`},Fe={id:`d9191efde70835ba5cfed6ceb69090c4efade488a245e71ab5ebd320914d2ad0`,name:`FlxAiSkillImport`,kind:`mutation`,plugin:`flx-ai`,document:`mutation FlxAiSkillImport($input: FlxAiSkillImportInput!) {
  flxAiSkillImport(input: $input) {
    result {
      imported
      notes
      overview {
        ...FlxAiSkillsOverviewFields
      }
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAiSkillFields on FlxAiSkill {
  slug
  name
  description
  version
  status
  bundled
  source
  changed
  saved
  fileCount
  hasScripts
  tasks
  exportUrl
}

fragment FlxAiSkillsOverviewFields on FlxAiSkillsOverview {
  restrict
  skills {
    ...FlxAiSkillFields
  }
}`},Ie={id:`cf20bd001ca38dfb6cfde68b6cf3c3338b3ec8ab2f1c32c3839bb6e986b2d82f`,name:`FlxAiSkills`,kind:`query`,plugin:`flx-ai`,document:`query FlxAiSkills {
  flxAiSkills {
    ...FlxAiSkillsOverviewFields
  }
}

fragment FlxAiSkillFields on FlxAiSkill {
  slug
  name
  description
  version
  status
  bundled
  source
  changed
  saved
  fileCount
  hasScripts
  tasks
  exportUrl
}

fragment FlxAiSkillsOverviewFields on FlxAiSkillsOverview {
  restrict
  skills {
    ...FlxAiSkillFields
  }
}`},Le={id:`6cde51e04a2e3a47ba5121f5df5cbdc44ff904a6612f8aeabc8e9a962f4a1d90`,name:`FlxAiSkillSave`,kind:`mutation`,plugin:`flx-ai`,document:`mutation FlxAiSkillSave($input: FlxAiSkillSaveInput!) {
  flxAiSkillSave(input: $input) {
    skill {
      ...FlxAiSkillDetailFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAiSkillDetailFields on FlxAiSkillDetail {
  skill {
    ...FlxAiSkillFields
  }
  body
  tools
  license
  compatibility
  example
  toolNames
  files {
    path
    size
    downloadUrl
  }
  evals {
    triggers {
      query
      shouldTrigger
    }
    cases {
      id
      prompt
      expectations
    }
  }
  results {
    trigger {
      ts {
        timestamp
        label
      }
      model
      hits
      total
      rate
      cost
      partial
      rows {
        query
        shouldTrigger
        triggered
        picked
      }
    }
    functional {
      ts {
        timestamp
        label
      }
      id
      prompt
      note
      judgeCost
      with {
        ...FlxAiSkillSideFields
      }
      without {
        ...FlxAiSkillSideFields
      }
      checks {
        text
        with
        without
      }
    }
  }
}

fragment FlxAiSkillFields on FlxAiSkill {
  slug
  name
  description
  version
  status
  bundled
  source
  changed
  saved
  fileCount
  hasScripts
  tasks
  exportUrl
}

fragment FlxAiSkillSideFields on FlxAiSkillSide {
  passed
  total
  in
  out
  cost
  ms
  output
}`},Re={id:`da67faeb795417a5c9c511c64f539a783b84b00959f301cdf4bcb51ca83159dd`,name:`FlxAiSkillsSettings`,kind:`mutation`,plugin:`flx-ai`,document:`mutation FlxAiSkillsSettings($input: FlxAiSkillsSettingsInput!) {
  flxAiSkillsSettings(input: $input) {
    overview {
      ...FlxAiSkillsOverviewFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAiSkillFields on FlxAiSkill {
  slug
  name
  description
  version
  status
  bundled
  source
  changed
  saved
  fileCount
  hasScripts
  tasks
  exportUrl
}

fragment FlxAiSkillsOverviewFields on FlxAiSkillsOverview {
  restrict
  skills {
    ...FlxAiSkillFields
  }
}`},ze={id:`b1420ef58530cffd638bfb94181dc30468180e48a8d5d28faa50553961fd57d1`,name:`FlxAiSkillTestRun`,kind:`mutation`,plugin:`flx-ai`,document:`mutation FlxAiSkillTestRun($input: FlxAiSkillTestRunInput!) {
  flxAiSkillTestRun(input: $input) {
    skill {
      ...FlxAiSkillDetailFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAiSkillDetailFields on FlxAiSkillDetail {
  skill {
    ...FlxAiSkillFields
  }
  body
  tools
  license
  compatibility
  example
  toolNames
  files {
    path
    size
    downloadUrl
  }
  evals {
    triggers {
      query
      shouldTrigger
    }
    cases {
      id
      prompt
      expectations
    }
  }
  results {
    trigger {
      ts {
        timestamp
        label
      }
      model
      hits
      total
      rate
      cost
      partial
      rows {
        query
        shouldTrigger
        triggered
        picked
      }
    }
    functional {
      ts {
        timestamp
        label
      }
      id
      prompt
      note
      judgeCost
      with {
        ...FlxAiSkillSideFields
      }
      without {
        ...FlxAiSkillSideFields
      }
      checks {
        text
        with
        without
      }
    }
  }
}

fragment FlxAiSkillFields on FlxAiSkill {
  slug
  name
  description
  version
  status
  bundled
  source
  changed
  saved
  fileCount
  hasScripts
  tasks
  exportUrl
}

fragment FlxAiSkillSideFields on FlxAiSkillSide {
  passed
  total
  in
  out
  cost
  ms
  output
}`},Be={id:`fdb8bd020db940528756b520ebf649d8516754ea03b16bd1d4cf43216eb556f5`,name:`FlxAiSkillToggle`,kind:`mutation`,plugin:`flx-ai`,document:`mutation FlxAiSkillToggle($input: FlxAiSkillToggleInput!) {
  flxAiSkillToggle(input: $input) {
    skill {
      ...FlxAiSkillDetailFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAiSkillDetailFields on FlxAiSkillDetail {
  skill {
    ...FlxAiSkillFields
  }
  body
  tools
  license
  compatibility
  example
  toolNames
  files {
    path
    size
    downloadUrl
  }
  evals {
    triggers {
      query
      shouldTrigger
    }
    cases {
      id
      prompt
      expectations
    }
  }
  results {
    trigger {
      ts {
        timestamp
        label
      }
      model
      hits
      total
      rate
      cost
      partial
      rows {
        query
        shouldTrigger
        triggered
        picked
      }
    }
    functional {
      ts {
        timestamp
        label
      }
      id
      prompt
      note
      judgeCost
      with {
        ...FlxAiSkillSideFields
      }
      without {
        ...FlxAiSkillSideFields
      }
      checks {
        text
        with
        without
      }
    }
  }
}

fragment FlxAiSkillFields on FlxAiSkill {
  slug
  name
  description
  version
  status
  bundled
  source
  changed
  saved
  fileCount
  hasScripts
  tasks
  exportUrl
}

fragment FlxAiSkillSideFields on FlxAiSkillSide {
  passed
  total
  in
  out
  cost
  ms
  output
}`},Ve={id:`97e294dc31a61739f94e276e07f3a784c69619c14137143d7fa6c20e6ffd6ab5`,name:`FlxAiSystems`,kind:`query`,plugin:`flx-ai`,document:`query FlxAiSystems {
  flxAiSystems {
    ...FlxAiSystemRow
  }
}

fragment FlxAiSystemRow on FlxAiSystem {
  source
  label
  installed
  active
  on
  model
  modelLabel
  calls
  tools
  tokens
  cost
  errors
  lastUsed {
    timestamp
    label
  }
  settingsPage
  hasAiSettings
}`},He={id:`d4ed3c9a54a944e4f3f13663d24756babda1e6af03f49a52568a6eae6f2b4230`,name:`FlxAiSystemSettings`,kind:`query`,plugin:`flx-ai`,document:`query FlxAiSystemSettings($source: String!) {
  flxAiSystemSettings(source: $source) {
    ...FlxAiSystemSettingsFields
  }
}

fragment FlxAiSystemSettingsFields on FlxAiSystemSettings {
  source
  label
  description
  on
  model
  defaultModel
  declared
  toolsTotal
  toolsOn
  sdkVersion
  fields {
    key
    type
    label
    help
    value
    min
    max
    options {
      id
      label
    }
  }
}`},Ue={id:`407dab4bb03fd8c1d73c33fc465338a17cbaeb37b57f8dc3caa479c173a9c284`,name:`FlxAiSystemSettingsUpdate`,kind:`mutation`,plugin:`flx-ai`,document:`mutation FlxAiSystemSettingsUpdate($input: FlxAiSystemSettingsUpdateInput!) {
  flxAiSystemSettingsUpdate(input: $input) {
    settings {
      ...FlxAiSystemSettingsFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAiSystemSettingsFields on FlxAiSystemSettings {
  source
  label
  description
  on
  model
  defaultModel
  declared
  toolsTotal
  toolsOn
  sdkVersion
  fields {
    key
    type
    label
    help
    value
    min
    max
    options {
      id
      label
    }
  }
}`},We={id:`73431ff2a62e32d7f2e91309552ed1c18343d40e544dd7ad09c09618c1c845fb`,name:`FlxAiSystemsUpdate`,kind:`mutation`,plugin:`flx-ai`,document:`mutation FlxAiSystemsUpdate($input: FlxAiSystemsUpdateInput!) {
  flxAiSystemsUpdate(input: $input) {
    systems {
      ...FlxAiSystemRow
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAiSystemRow on FlxAiSystem {
  source
  label
  installed
  active
  on
  model
  modelLabel
  calls
  tools
  tokens
  cost
  errors
  lastUsed {
    timestamp
    label
  }
  settingsPage
  hasAiSettings
}`},Ge={id:`968bc851fc41b9038e26b9f469b50c6b8abc9aa6a0231c99c42f65810f2f65da`,name:`FlxAiTaskDelete`,kind:`mutation`,plugin:`flx-ai`,document:`mutation FlxAiTaskDelete($input: FlxAiTaskDeleteInput!) {
  flxAiTaskDelete(input: $input) {
    deleted
    errors {
      code
      message
      field
    }
  }
}`},Ke={id:`a716b6d24e46024257e51c1690e1e1283a388f1806a112617551e4ad58a552bb`,name:`FlxAiTaskRun`,kind:`mutation`,plugin:`flx-ai`,document:`mutation FlxAiTaskRun($input: FlxAiTaskRunInput!) {
  flxAiTaskRun(input: $input) {
    task {
      ...FlxAiTaskFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAiRecipientFields on FlxAiRecipient {
  kind
  id
  name
  email
  phone
  jid
  sub
  channels
}

fragment FlxAiTaskFields on FlxAiTask {
  id
  title
  prompt
  schedule {
    freq
    time
    days
    day
    every
    at
  }
  scheduleLabel
  status
  nextRun {
    timestamp
    label
  }
  lastRun {
    timestamp
    label
  }
  lastState
  lastError
  lastOutput
  runs
  cost
  avgMs
  chatId
  owner
  mine
  skill
  unread
  notify {
    mode
    email
    panel
    whatsapp
    promo
    label
    to {
      ...FlxAiRecipientFields
    }
  }
  workspace {
    dir
    access
    folders
  }
}`},qe={id:`430fa2417957a3261f5b5cad236830f3d186555265e97f90c244bea62694201b`,name:`FlxAiTasks`,kind:`query`,plugin:`flx-ai`,document:`query FlxAiTasks {
  flxAiTasks {
    ...FlxAiTaskOverviewFields
  }
}

fragment FlxAiRecipientFields on FlxAiRecipient {
  kind
  id
  name
  email
  phone
  jid
  sub
  channels
}

fragment FlxAiTaskFields on FlxAiTask {
  id
  title
  prompt
  schedule {
    freq
    time
    days
    day
    every
    at
  }
  scheduleLabel
  status
  nextRun {
    timestamp
    label
  }
  lastRun {
    timestamp
    label
  }
  lastState
  lastError
  lastOutput
  runs
  cost
  avgMs
  chatId
  owner
  mine
  skill
  unread
  notify {
    mode
    email
    panel
    whatsapp
    promo
    label
    to {
      ...FlxAiRecipientFields
    }
  }
  workspace {
    dir
    access
    folders
  }
}

fragment FlxAiTaskOverviewFields on FlxAiTaskOverview {
  enabled
  nextRun {
    timestamp
    label
  }
  awaiting
  lastCheck {
    timestamp
    label
  }
  workspaceReady
  whatsappReady
  ownerEmail
  timezone
  skills {
    slug
    name
    active
  }
  channels {
    email
    sms
    whatsapp
  }
  tasks {
    ...FlxAiTaskFields
  }
}`},Je={id:`1f4f0cf7a4e19e42faa4145528018626aa1c712f6d77cb4c87781073e74ab24d`,name:`FlxAiTaskSave`,kind:`mutation`,plugin:`flx-ai`,document:`mutation FlxAiTaskSave($input: FlxAiTaskSaveInput!) {
  flxAiTaskSave(input: $input) {
    task {
      ...FlxAiTaskFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAiRecipientFields on FlxAiRecipient {
  kind
  id
  name
  email
  phone
  jid
  sub
  channels
}

fragment FlxAiTaskFields on FlxAiTask {
  id
  title
  prompt
  schedule {
    freq
    time
    days
    day
    every
    at
  }
  scheduleLabel
  status
  nextRun {
    timestamp
    label
  }
  lastRun {
    timestamp
    label
  }
  lastState
  lastError
  lastOutput
  runs
  cost
  avgMs
  chatId
  owner
  mine
  skill
  unread
  notify {
    mode
    email
    panel
    whatsapp
    promo
    label
    to {
      ...FlxAiRecipientFields
    }
  }
  workspace {
    dir
    access
    folders
  }
}`},Ye={id:`534e50822d3b85dbba646ca9b3fe4266802f3a320c8df8cdbc649d8abf8777be`,name:`FlxAiTaskSetActive`,kind:`mutation`,plugin:`flx-ai`,document:`mutation FlxAiTaskSetActive($input: FlxAiTaskSetActiveInput!) {
  flxAiTaskSetActive(input: $input) {
    task {
      ...FlxAiTaskFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAiRecipientFields on FlxAiRecipient {
  kind
  id
  name
  email
  phone
  jid
  sub
  channels
}

fragment FlxAiTaskFields on FlxAiTask {
  id
  title
  prompt
  schedule {
    freq
    time
    days
    day
    every
    at
  }
  scheduleLabel
  status
  nextRun {
    timestamp
    label
  }
  lastRun {
    timestamp
    label
  }
  lastState
  lastError
  lastOutput
  runs
  cost
  avgMs
  chatId
  owner
  mine
  skill
  unread
  notify {
    mode
    email
    panel
    whatsapp
    promo
    label
    to {
      ...FlxAiRecipientFields
    }
  }
  workspace {
    dir
    access
    folders
  }
}`},Xe={id:`5b14958f712eea70ed3c52f18f2399b72ff469ae34b95246c31fdc9b2481caad`,name:`FlxAiTasksToggle`,kind:`mutation`,plugin:`flx-ai`,document:`mutation FlxAiTasksToggle($input: FlxAiTasksToggleInput!) {
  flxAiTasksToggle(input: $input) {
    overview {
      ...FlxAiTaskOverviewFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAiRecipientFields on FlxAiRecipient {
  kind
  id
  name
  email
  phone
  jid
  sub
  channels
}

fragment FlxAiTaskFields on FlxAiTask {
  id
  title
  prompt
  schedule {
    freq
    time
    days
    day
    every
    at
  }
  scheduleLabel
  status
  nextRun {
    timestamp
    label
  }
  lastRun {
    timestamp
    label
  }
  lastState
  lastError
  lastOutput
  runs
  cost
  avgMs
  chatId
  owner
  mine
  skill
  unread
  notify {
    mode
    email
    panel
    whatsapp
    promo
    label
    to {
      ...FlxAiRecipientFields
    }
  }
  workspace {
    dir
    access
    folders
  }
}

fragment FlxAiTaskOverviewFields on FlxAiTaskOverview {
  enabled
  nextRun {
    timestamp
    label
  }
  awaiting
  lastCheck {
    timestamp
    label
  }
  workspaceReady
  whatsappReady
  ownerEmail
  timezone
  skills {
    slug
    name
    active
  }
  channels {
    email
    sms
    whatsapp
  }
  tasks {
    ...FlxAiTaskFields
  }
}`},Ze={id:`89cc3100bddc0b80ca45c79713741b1e5c52fbff15fcc12aa33aa648bfa6b3cd`,name:`FlxAiToolPick`,kind:`mutation`,plugin:`flx-ai`,document:`mutation FlxAiToolPick($input: FlxAiToolPickInput!) {
  flxAiToolPick(input: $input) {
    tools {
      ...FlxAiToolRow
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAiToolRow on FlxAiTool {
  name
  title
  description
  source
  sourceLabel
  readonly
  approval
  capability
  mcp
  chat
  off
  aliases
  duplicate
  rivals
  prefixed
  calls
  errors
  avgMs
}`},Qe={id:`2ac9ecc70a8c53e97b50f2b9b4761536f293a681d6e3e0c4fe65ae7b83a2cacb`,name:`FlxAiTools`,kind:`query`,plugin:`flx-ai`,document:`query FlxAiTools {
  flxAiTools {
    ...FlxAiToolRow
  }
}

fragment FlxAiToolRow on FlxAiTool {
  name
  title
  description
  source
  sourceLabel
  readonly
  approval
  capability
  mcp
  chat
  off
  aliases
  duplicate
  rivals
  prefixed
  calls
  errors
  avgMs
}`},$e={id:`fa6d026ab04301f37b80092e734c35cea8adfdf785d61057e8a0d53f71e4fdae`,name:`FlxAiToolsUpdate`,kind:`mutation`,plugin:`flx-ai`,document:`mutation FlxAiToolsUpdate($input: FlxAiToolsUpdateInput!) {
  flxAiToolsUpdate(input: $input) {
    tools {
      ...FlxAiToolRow
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAiToolRow on FlxAiTool {
  name
  title
  description
  source
  sourceLabel
  readonly
  approval
  capability
  mcp
  chat
  off
  aliases
  duplicate
  rivals
  prefixed
  calls
  errors
  avgMs
}`},et={id:`38c66e1db90a0c7f811614cb50f0f82d679a21ff93ebe0cbf3b021b9e5a9f7af`,name:`FlxAnalyticsAggregate`,kind:`mutation`,plugin:`flx-analytics`,document:`mutation FlxAnalyticsAggregate($input: FlxAnalyticsAggregateInput!) {
  flxAnalyticsAggregate(input: $input) {
    processed
    settings {
      ...FlxAnalyticsSettingsFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAnalyticsSettingsFields on FlxAnalyticsSettings {
  on
  method
  methodNow
  dnt
  excludeRoles
  excludeIps
  evOutbound
  evDownload
  evContact
  evSearch
  evDonation
  postsColumn
  adminbar
  keepMonths
  tmHub
  hubEndpoint
  lastAggregated {
    iso
    label
    relative
  }
  pendingBytes
  pendingLabel
  fastPossible
  fastTest
  roles {
    value
    label
  }
  funnels {
    id
    name
    steps {
      label
      type
      value
    }
  }
  funnelDefaults {
    id
    name
    steps {
      label
      type
      value
    }
  }
  funnelEvents {
    value
    label
  }
  funnelPages {
    path
    title
  }
  koko {
    days
    first
    last
  }
  exportUrl
}`},tt={id:`6b342c00c7aeb5b90485e9ccd04debf159a54692615072abccfe121ae406f79f`,name:`FlxAnalyticsBreakdown`,kind:`query`,plugin:`flx-analytics`,document:`query FlxAnalyticsBreakdown($filter: FlxAnalyticsFilterInput, $kind: FlxAnalyticsDimKind!, $first: Int, $after: String) {
  flxAnalyticsBreakdown(
    filter: $filter
    kind: $kind
    first: $first
    after: $after
  ) {
    totalCount
    pageInfo {
      hasNextPage
      endCursor
    }
    nodes {
      ...FlxAnalyticsDimRowFields
    }
  }
}

fragment FlxAnalyticsDimRowFields on FlxAnalyticsDimRow {
  value
  label
  visitors
  pageviews
}`},nt={id:`2023f590bac125700fa5bcb6ddf42b8117fe52804f68d372a0a34d4868d6832b`,name:`FlxAnalyticsConfig`,kind:`query`,plugin:`flx-analytics`,document:`query FlxAnalyticsConfig {
  flxAnalyticsConfig {
    presets {
      value
      label
    }
    kinds {
      value
      label
    }
    events {
      value
      label
    }
    channels {
      value
      label
    }
    segments {
      value
      label
    }
    funnelBy {
      value
      label
    }
    goals {
      value
      label
    }
    defaultGoal
    canManageRefs
    canManage
    ignoreBrowser
    fastEndpoint
    exportUrl
    homeUrl
    settingsUrl
    funnelSettingsUrl
    hasWorldMap
  }
}`},rt={id:`5576bd9bb02666b281e1c009983a7c270480a77cf90231fd8ba61016a7056037`,name:`FlxAnalyticsEvents`,kind:`query`,plugin:`flx-analytics`,document:`query FlxAnalyticsEvents($filter: FlxAnalyticsFilterInput, $name: String, $first: Int, $after: String) {
  flxAnalyticsEvents(filter: $filter, name: $name, first: $first, after: $after) {
    totalCount
    pageInfo {
      hasNextPage
      endCursor
    }
    nodes {
      ...FlxAnalyticsEventRowFields
    }
  }
}

fragment FlxAnalyticsEventRowFields on FlxAnalyticsEventRow {
  name
  label
  param
  hits
  uniques
  amount
}`},it={id:`79d1dccd00bee3f2f3c4de1ed9fa6ff89fd2056b81518e5f7e92466bdbf3a388`,name:`FlxAnalyticsFastTest`,kind:`mutation`,plugin:`flx-analytics`,document:`mutation FlxAnalyticsFastTest($input: FlxAnalyticsFastTestInput!) {
  flxAnalyticsFastTest(input: $input) {
    method
    errors {
      code
      message
      field
    }
  }
}`},at={id:`ea6bd1bf4b9cbda61bd0c6e6053256c45c01af2682b85d64981868aa0b5d82f8`,name:`FlxAnalyticsFunnel`,kind:`query`,plugin:`flx-analytics`,document:`query FlxAnalyticsFunnel($filter: FlxAnalyticsFilterInput, $id: Int, $by: FlxAnalyticsFunnelBy) {
  flxAnalyticsFunnel(filter: $filter, id: $id, by: $by) {
    ...FlxAnalyticsFunnelFields
  }
}

fragment FlxAnalyticsFunnelFields on FlxAnalyticsFunnel {
  found
  id
  name
  by
  steps {
    label
    type
    value
    count
    rate
    drop
  }
  groups {
    value
    label
    counts
    rate
  }
  funnels {
    id
    name
  }
}`},ot={id:`712f94387c03d252e5e19ad5cc11d4f20cc35fa4b778aba666cae6a27dff36a5`,name:`FlxAnalyticsJourneys`,kind:`query`,plugin:`flx-analytics`,document:`query FlxAnalyticsJourneys($filter: FlxAnalyticsFilterInput, $options: FlxAnalyticsJourneysInput) {
  flxAnalyticsJourneys(filter: $filter, options: $options) {
    range {
      ...FlxAnalyticsRangeFields
    }
    options {
      steps
      from
      to
      goal
      group
      top
    }
    goals {
      value
      label
    }
    summary {
      sessions
      multi
      multiPct
      multiChange
      avgLen
      avgLenChange
      topEntry {
        key
        label
        count
        pct
      }
      topExit {
        key
        label
        count
        pct
      }
      goalRate
      goalReached
      goalChange
    }
    flow {
      columns {
        nodes {
          key
          label
          path
          ev
          count
          ends
        }
      }
      links {
        step
        from
        to
        count
      }
    }
    paths {
      top
      total
      items {
        sessions
        reached
        share
        prev
        change
        rate
        steps {
          key
          label
          path
          ev
        }
      }
    }
  }
}

fragment FlxAnalyticsRangeFields on FlxAnalyticsRange {
  preset
  start
  end
  label
  days
  prevStart
  prevEnd
}`},st={id:`e7a13b823796a603132470f9f248230c22cedfd4d2391e05e1a1a6626ecbd35a`,name:`FlxAnalyticsKokoImport`,kind:`mutation`,plugin:`flx-analytics`,document:`mutation FlxAnalyticsKokoImport($input: FlxAnalyticsKokoImportInput!) {
  flxAnalyticsKokoImport(input: $input) {
    rows
    settings {
      ...FlxAnalyticsSettingsFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAnalyticsSettingsFields on FlxAnalyticsSettings {
  on
  method
  methodNow
  dnt
  excludeRoles
  excludeIps
  evOutbound
  evDownload
  evContact
  evSearch
  evDonation
  postsColumn
  adminbar
  keepMonths
  tmHub
  hubEndpoint
  lastAggregated {
    iso
    label
    relative
  }
  pendingBytes
  pendingLabel
  fastPossible
  fastTest
  roles {
    value
    label
  }
  funnels {
    id
    name
    steps {
      label
      type
      value
    }
  }
  funnelDefaults {
    id
    name
    steps {
      label
      type
      value
    }
  }
  funnelEvents {
    value
    label
  }
  funnelPages {
    path
    title
  }
  koko {
    days
    first
    last
  }
  exportUrl
}`},ct={id:`8d1c4f7574619f7eb39e4b908cdd7ff3e11a3b13bc255f0e2b3f8efd83489839`,name:`FlxAnalyticsPage`,kind:`query`,plugin:`flx-analytics`,document:`query FlxAnalyticsPage($filter: FlxAnalyticsFilterInput, $target: String!) {
  flxAnalyticsPage(filter: $filter, target: $target) {
    found
    paths
    visitors
    pageviews
    series {
      date
      visitors
      pageviews
    }
  }
}`},lt={id:`ebbac7ddcb08b32fb8b2c0eb5b67c80284fa09be3165b30eebeae0a282cee423`,name:`FlxAnalyticsPages`,kind:`query`,plugin:`flx-analytics`,document:`query FlxAnalyticsPages($filter: FlxAnalyticsFilterInput, $q: String, $only404: Boolean, $first: Int, $after: String) {
  flxAnalyticsPages(
    filter: $filter
    q: $q
    only404: $only404
    first: $first
    after: $after
  ) {
    totalCount
    pageInfo {
      hasNextPage
      endCursor
    }
    nodes {
      ...FlxAnalyticsPageRowFields
    }
  }
}

fragment FlxAnalyticsPageRowFields on FlxAnalyticsPageRow {
  path
  url
  postId
  title
  is404
  visitors
  pageviews
}`},ut={id:`db042cdd9f459d72081431f7df6d8a9e1081c5230eef59de2e263c30dcb9d698`,name:`FlxAnalyticsRealtime`,kind:`query`,plugin:`flx-analytics`,document:`query FlxAnalyticsRealtime($filter: FlxAnalyticsFilterInput, $minutes: Int, $kpi: Boolean) {
  flxAnalyticsRealtime(filter: $filter, minutes: $minutes, kpi: $kpi) {
    ...FlxAnalyticsRealtimeFields
    kpi {
      ...FlxAnalyticsKpiFields
    }
  }
}

fragment FlxAnalyticsKpiFields on FlxAnalyticsKpi {
  totals {
    visitors
    pageviews
  }
  prev {
    visitors
    pageviews
  }
  visits {
    sessions
    avgDuration
    bounceRate
    pagesPer
  }
  visitsPrev {
    sessions
    avgDuration
    bounceRate
    pagesPer
  }
  change {
    visitors
    pageviews
    sessions
    avgDuration
    bounceRate
    pagesPer
  }
  series {
    group
    items {
      date
      visitors
      pageviews
    }
  }
}

fragment FlxAnalyticsRealtimeFields on FlxAnalyticsRealtime {
  minutes
  active
  visitors
  pageviews
  perMinute
  updated {
    iso
    label
    relative
  }
  pages {
    path
    title
    pageviews
  }
  referrers {
    host
    pageviews
  }
  countries {
    value
    label
    visitors
  }
  codes {
    code
    label
    visitors
  }
}`},dt={id:`3c8464c3ca4e71ec015a9a16728f8a3696bdbd22a4e4eecc19312c893c3d4db1`,name:`FlxAnalyticsReferrers`,kind:`query`,plugin:`flx-analytics`,document:`query FlxAnalyticsReferrers($filter: FlxAnalyticsFilterInput, $q: String, $first: Int, $after: String) {
  flxAnalyticsReferrers(filter: $filter, q: $q, first: $first, after: $after) {
    totalCount
    pageInfo {
      hasNextPage
      endCursor
    }
    nodes {
      ...FlxAnalyticsReferrerRowFields
    }
  }
}

fragment FlxAnalyticsReferrerRowFields on FlxAnalyticsReferrerRow {
  host
  channel
  channelLabel
  visitors
  pageviews
}`},ft={id:`59ee013d5260056c879e17dc79e67240198450d0cb156e6425159922a2d37744`,name:`FlxAnalyticsRefSave`,kind:`mutation`,plugin:`flx-analytics`,document:`mutation FlxAnalyticsRefSave($input: FlxAnalyticsRefSaveInput!) {
  flxAnalyticsRefSave(input: $input) {
    ref {
      code
      name
      url
    }
    errors {
      code
      message
      field
    }
  }
}`},pt={id:`8379b10f9853966238a2d54a9b2b4dd22175b692573038145ee03bf5b3501f45`,name:`FlxAnalyticsReport`,kind:`query`,plugin:`flx-analytics`,document:`query FlxAnalyticsReport($filter: FlxAnalyticsFilterInput) {
  flxAnalyticsReport(filter: $filter) {
    range {
      ...FlxAnalyticsRangeFields
    }
    filter {
      seg
      rc
    }
    kpi {
      ...FlxAnalyticsKpiFields
    }
    pages {
      total
      items {
        ...FlxAnalyticsPageRowFields
      }
    }
    notFound {
      total
      items {
        ...FlxAnalyticsPageRowFields
      }
    }
    referrers {
      total
      items {
        ...FlxAnalyticsReferrerRowFields
      }
    }
    dims {
      kind
      total
      items {
        ...FlxAnalyticsDimRowFields
      }
    }
    segments {
      value
      label
      visitors
      pageviews
    }
    refs {
      ...FlxAnalyticsRefFields
    }
    funnel {
      ...FlxAnalyticsFunnelFields
    }
    eventSummary {
      name
      label
      hits
      uniques
      amount
    }
    events {
      total
      items {
        ...FlxAnalyticsEventRowFields
      }
    }
    realtime {
      ...FlxAnalyticsRealtimeFields
    }
  }
}

fragment FlxAnalyticsDimRowFields on FlxAnalyticsDimRow {
  value
  label
  visitors
  pageviews
}

fragment FlxAnalyticsEventRowFields on FlxAnalyticsEventRow {
  name
  label
  param
  hits
  uniques
  amount
}

fragment FlxAnalyticsFunnelFields on FlxAnalyticsFunnel {
  found
  id
  name
  by
  steps {
    label
    type
    value
    count
    rate
    drop
  }
  groups {
    value
    label
    counts
    rate
  }
  funnels {
    id
    name
  }
}

fragment FlxAnalyticsKpiFields on FlxAnalyticsKpi {
  totals {
    visitors
    pageviews
  }
  prev {
    visitors
    pageviews
  }
  visits {
    sessions
    avgDuration
    bounceRate
    pagesPer
  }
  visitsPrev {
    sessions
    avgDuration
    bounceRate
    pagesPer
  }
  change {
    visitors
    pageviews
    sessions
    avgDuration
    bounceRate
    pagesPer
  }
  series {
    group
    items {
      date
      visitors
      pageviews
    }
  }
}

fragment FlxAnalyticsPageRowFields on FlxAnalyticsPageRow {
  path
  url
  postId
  title
  is404
  visitors
  pageviews
}

fragment FlxAnalyticsRangeFields on FlxAnalyticsRange {
  preset
  start
  end
  label
  days
  prevStart
  prevEnd
}

fragment FlxAnalyticsRealtimeFields on FlxAnalyticsRealtime {
  minutes
  active
  visitors
  pageviews
  perMinute
  updated {
    iso
    label
    relative
  }
  pages {
    path
    title
    pageviews
  }
  referrers {
    host
    pageviews
  }
  countries {
    value
    label
    visitors
  }
  codes {
    code
    label
    visitors
  }
}

fragment FlxAnalyticsReferrerRowFields on FlxAnalyticsReferrerRow {
  host
  channel
  channelLabel
  visitors
  pageviews
}

fragment FlxAnalyticsRefFields on FlxAnalyticsRef {
  code
  name
  label
  url
  visitors
  pageviews
  sessions
  pagesPer
  avgDuration
  donations
  amount
  deepest
  deepestLabel
  completed
}`},mt={id:`ce33713a41cfcf183974cb43003436209c4bedc460a35228a0fd27982819f466`,name:`FlxAnalyticsReset`,kind:`mutation`,plugin:`flx-analytics`,document:`mutation FlxAnalyticsReset($input: FlxAnalyticsResetInput!) {
  flxAnalyticsReset(input: $input) {
    settings {
      ...FlxAnalyticsSettingsFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAnalyticsSettingsFields on FlxAnalyticsSettings {
  on
  method
  methodNow
  dnt
  excludeRoles
  excludeIps
  evOutbound
  evDownload
  evContact
  evSearch
  evDonation
  postsColumn
  adminbar
  keepMonths
  tmHub
  hubEndpoint
  lastAggregated {
    iso
    label
    relative
  }
  pendingBytes
  pendingLabel
  fastPossible
  fastTest
  roles {
    value
    label
  }
  funnels {
    id
    name
    steps {
      label
      type
      value
    }
  }
  funnelDefaults {
    id
    name
    steps {
      label
      type
      value
    }
  }
  funnelEvents {
    value
    label
  }
  funnelPages {
    path
    title
  }
  koko {
    days
    first
    last
  }
  exportUrl
}`},ht={id:`129cfba2b194904d644f1f6c1a89065b2c3534dd0982d6aa88d30aa855920c9f`,name:`FlxAnalyticsSettings`,kind:`query`,plugin:`flx-analytics`,document:`query FlxAnalyticsSettings {
  flxAnalyticsSettings {
    ...FlxAnalyticsSettingsFields
  }
}

fragment FlxAnalyticsSettingsFields on FlxAnalyticsSettings {
  on
  method
  methodNow
  dnt
  excludeRoles
  excludeIps
  evOutbound
  evDownload
  evContact
  evSearch
  evDonation
  postsColumn
  adminbar
  keepMonths
  tmHub
  hubEndpoint
  lastAggregated {
    iso
    label
    relative
  }
  pendingBytes
  pendingLabel
  fastPossible
  fastTest
  roles {
    value
    label
  }
  funnels {
    id
    name
    steps {
      label
      type
      value
    }
  }
  funnelDefaults {
    id
    name
    steps {
      label
      type
      value
    }
  }
  funnelEvents {
    value
    label
  }
  funnelPages {
    path
    title
  }
  koko {
    days
    first
    last
  }
  exportUrl
}`},gt={id:`fcf4e0148b6d01ec7f05e578011d35764659fdef2afb0d3cd5438e14707c4c8f`,name:`FlxAnalyticsSettingsSave`,kind:`mutation`,plugin:`flx-analytics`,document:`mutation FlxAnalyticsSettingsSave($input: FlxAnalyticsSettingsSaveInput!) {
  flxAnalyticsSettingsSave(input: $input) {
    settings {
      ...FlxAnalyticsSettingsFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAnalyticsSettingsFields on FlxAnalyticsSettings {
  on
  method
  methodNow
  dnt
  excludeRoles
  excludeIps
  evOutbound
  evDownload
  evContact
  evSearch
  evDonation
  postsColumn
  adminbar
  keepMonths
  tmHub
  hubEndpoint
  lastAggregated {
    iso
    label
    relative
  }
  pendingBytes
  pendingLabel
  fastPossible
  fastTest
  roles {
    value
    label
  }
  funnels {
    id
    name
    steps {
      label
      type
      value
    }
  }
  funnelDefaults {
    id
    name
    steps {
      label
      type
      value
    }
  }
  funnelEvents {
    value
    label
  }
  funnelPages {
    path
    title
  }
  koko {
    days
    first
    last
  }
  exportUrl
}`},_t={id:`eb5453fc995071cd78ac870527d7da1090a3441f298f6113f2af7cfe9fde45f4`,name:`FlxAnalyticsTelemetry`,kind:`query`,plugin:`flx-analytics`,document:`query FlxAnalyticsTelemetry($days: Int, $country: String) {
  flxAnalyticsTelemetry(days: $days, country: $country) {
    enabled
    endpoint
    days
    country
    countries {
      code
      name
      sites
    }
    overview {
      installs
      reports
      errorsOpen
      fatalOpen
      events
      appUsage {
        day
        platform
        accounts
      }
      usage {
        slug
        name
        sites
        topVersion
      }
      pairs {
        aName
        bName
        sites
      }
      combos {
        names
        sites
      }
      php {
        key
        label
        sites
      }
      wp {
        key
        label
        sites
      }
      locales {
        key
        label
        sites
      }
      countries {
        key
        label
        sites
      }
    }
    onboarding {
      runs
      done
      skipped
      left
      medianSeconds
      reach {
        step
        label
        count
      }
      stops {
        step
        label
        outcome
        count
      }
      cards {
        slug
        name
        picked
        dropped
        recOff
      }
      presets {
        key
        count
      }
      styles {
        key
        count
      }
    }
  }
}`},vt={id:`98c319fa61824c0c4714f4d86466d15123634d74291edb45f9001c7d7b6b7fbb`,name:`FlxAnalyticsTelemetryErrors`,kind:`query`,plugin:`flx-analytics`,document:`query FlxAnalyticsTelemetryErrors($days: Int, $country: String, $plugin: String, $type: String) {
  flxAnalyticsTelemetryErrors(
    days: $days
    country: $country
    plugin: $plugin
    type: $type
  ) {
    plugins {
      value
      label
    }
    items {
      hash
      type
      fatal
      message
      more
      file
      line
      plugin
      pluginName
      version
      sites
      count
      last {
        iso
        label
        relative
      }
    }
  }
}`},yt={id:`d64ae79eb5491a540154bd58029d69fc0b5e212e8c46414279d4ca0eaa940e1d`,name:`FlxAnalyticsTelemetryForget`,kind:`mutation`,plugin:`flx-analytics`,document:`mutation FlxAnalyticsTelemetryForget($input: FlxAnalyticsTelemetryForgetInput!) {
  flxAnalyticsTelemetryForget(input: $input) {
    removed
    errors {
      code
      message
      field
    }
  }
}`},bt={id:`1dd252522e2e7e352cbe31ebb7ef763661f7f52d407b0023f418e1365e0d5aa8`,name:`FlxAppAccess`,kind:`query`,plugin:`flx-app`,document:`query FlxAppAccess($all: Boolean) {
  flxAppAccess(all: $all) {
    devices {
      id
      name
      platform
      app
      brand
      push
      lastSeen
      lastSeenAgo
      userId
      user
      current
    }
    rows {
      id
      kind
      name
      hint
      userId
      user
      created
      lastUsed
      lastIp
      expires
    }
    canCreateKeys
    canManage
    downloads {
      macos
      windows
      windowsMsi
    }
  }
}`},xt={id:`0410fe39ca78d5cd046a033c326dd6bd357096aaab36212f8c0f44f9056de2c1`,name:`FlxAppAccessRevoke`,kind:`mutation`,plugin:`flx-app`,document:`mutation FlxAppAccessRevoke($input: FlxAppAccessRevokeInput!) {
  flxAppAccessRevoke(input: $input) {
    ok
    errors {
      code
      message
      field
    }
  }
}`},St={id:`1860c58a8fdc3e9a90238fafaef5f1ecdc4bcf298ce323ef674dd35eefbe2e6c`,name:`FlxAppAdminAppearance`,kind:`query`,plugin:`flx-app`,document:`query FlxAppAdminAppearance {
  flxAppAdminAppearance {
    ...FlxAppAdminAppearanceFields
  }
}

fragment FlxAppAdminAppearanceFields on FlxAppAdminAppearance {
  option
  theme
  fonts
  colorKeys {
    key
    label
  }
  targets {
    label
    items {
      key
      label
    }
  }
  targetLabels {
    key
    label
  }
  screens {
    key
    label
    on
  }
  previewMobile
  previewDesktop
}`},Ct={id:`762de9d5115d73d8f01452c7b5f8a8ac15213df2102f3986d735018483a7670b`,name:`FlxAppAdminAppearanceSave`,kind:`mutation`,plugin:`flx-app`,document:`mutation FlxAppAdminAppearanceSave($input: FlxAppAdminAppearanceSaveInput!) {
  flxAppAdminAppearanceSave(input: $input) {
    appearance {
      ...FlxAppAdminAppearanceFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAppAdminAppearanceFields on FlxAppAdminAppearance {
  option
  theme
  fonts
  colorKeys {
    key
    label
  }
  targets {
    label
    items {
      key
      label
    }
  }
  targetLabels {
    key
    label
  }
  screens {
    key
    label
    on
  }
  previewMobile
  previewDesktop
}`},wt={id:`14ba5b9cfa34c05e5bef9a80d5087b56019d5b4c4a5a22ce7810d12dd6089f8c`,name:`FlxAppAdminClientCreate`,kind:`mutation`,plugin:`flx-app`,document:`mutation FlxAppAdminClientCreate($input: FlxAppAdminClientCreateInput!) {
  flxAppAdminClientCreate(input: $input) {
    client {
      ...FlxAppAdminClientFields
    }
    secret
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAppAdminClientFields on FlxAppAdminClient {
  id
  name
  redirectUris
  kind
  hasSecret
}`},Tt={id:`0acad378aa0aa39d0d878475c0e4c2c5e8a5a09045e3bd946641c722c6b0f44b`,name:`FlxAppAdminClientDelete`,kind:`mutation`,plugin:`flx-app`,document:`mutation FlxAppAdminClientDelete($input: FlxAppAdminClientDeleteInput!) {
  flxAppAdminClientDelete(input: $input) {
    ok
    errors {
      code
      message
      field
    }
  }
}`},Et={id:`0aa8eaf58f40a410644147b5f052aa2441f94a7c247af742f281bd5590f5b61f`,name:`FlxAppAdminClients`,kind:`query`,plugin:`flx-app`,document:`query FlxAppAdminClients {
  flxAppAdminClients {
    clients {
      ...FlxAppAdminClientFields
    }
    connection {
      key
      label
    }
  }
}

fragment FlxAppAdminClientFields on FlxAppAdminClient {
  id
  name
  redirectUris
  kind
  hasSecret
}`},Dt={id:`67b0edec2f4ef8fb57c5f796df9e32ec167f35dae7bec4196df4edcdff650a82`,name:`FlxAppAdminMenu`,kind:`query`,plugin:`flx-app`,document:`query FlxAppAdminMenu {
  flxAppAdminMenu {
    available
    editorUrl
    platforms {
      key
      label
    }
    rows {
      role
      menu
      platforms {
        key
        visible
      }
    }
  }
}`},Ot={id:`e27de38feec02d07f97aa0a6cee1f3782bf39e4b41f0fd3cf84edb52d04a7d74`,name:`FlxAppAdminMobile`,kind:`query`,plugin:`flx-app`,document:`query FlxAppAdminMobile {
  flxAppAdminMobile {
    ...FlxAppAdminMobileFields
  }
}

fragment FlxAppAdminMobileFields on FlxAppAdminMobile {
  genericApp
  storeIos
  storeAndroid
  pushEnabled
  pushHide
  hasExpoToken
  embedFront
  devRedirects
  apps {
    id
    name
    platform
    redirectUris
  }
  deviceCount
  pushCount
  lastPush {
    at
    ago
    sent
    failed
    error
  }
  bootstrapUrl
  preset
}`},kt={id:`3140882c7e64b03a33a9bdeaab1dc3b5eb7c50ba5709a2a95778672679795ae2`,name:`FlxAppAdminMobileSave`,kind:`mutation`,plugin:`flx-app`,document:`mutation FlxAppAdminMobileSave($input: FlxAppAdminMobileSaveInput!) {
  flxAppAdminMobileSave(input: $input) {
    mobile {
      ...FlxAppAdminMobileFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAppAdminMobileFields on FlxAppAdminMobile {
  genericApp
  storeIos
  storeAndroid
  pushEnabled
  pushHide
  hasExpoToken
  embedFront
  devRedirects
  apps {
    id
    name
    platform
    redirectUris
  }
  deviceCount
  pushCount
  lastPush {
    at
    ago
    sent
    failed
    error
  }
  bootstrapUrl
  preset
}`},At={id:`23953eab015437dc0f727a62ee3d73cb1e6cb45be22fc7f6b79e101318571d10`,name:`FlxAppAdminModules`,kind:`query`,plugin:`flx-app`,document:`query FlxAppAdminModules {
  flxAppAdminModules {
    ...FlxAppAdminModuleFields
  }
}

fragment FlxAppAdminModuleFields on FlxAppAdminModule {
  id
  title
  menu
  cap
  version
  kind
  screens
  errors
  on
}`},jt={id:`a7aad76ad18dbda2567f29ad4d8b488efe4043659ae782a8d0f92eefba54349c`,name:`FlxAppAdminModulesSave`,kind:`mutation`,plugin:`flx-app`,document:`mutation FlxAppAdminModulesSave($input: FlxAppAdminModulesSaveInput!) {
  flxAppAdminModulesSave(input: $input) {
    modules {
      ...FlxAppAdminModuleFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAppAdminModuleFields on FlxAppAdminModule {
  id
  title
  menu
  cap
  version
  kind
  screens
  errors
  on
}`},Mt={id:`b9dddc6a4c12070645fd30a6fbdf39863d2b58ea1cbe71f7ebb5ee2db6bc9b3a`,name:`FlxAppAdminPushTest`,kind:`mutation`,plugin:`flx-app`,document:`mutation FlxAppAdminPushTest {
  flxAppAdminPushTest(input: {  }) {
    sent
    failed
    skipped
    errors {
      code
      message
      field
    }
  }
}`},Nt={id:`b7d4bf6833511227a38948aef18cf38f05a29043d4dbfc3b04e49fcc1878ec06`,name:`FlxAppAdminSettings`,kind:`query`,plugin:`flx-app`,document:`query FlxAppAdminSettings {
  flxAppAdminSettings {
    ...FlxAppAdminSettingsFields
  }
}

fragment FlxAppAdminSettingsFields on FlxAppAdminSettings {
  accessMinutes
  refreshDays
  dynamicClients
  webSession
  otpEnabled
  otpCreate
  otpStaff
  phoneSelfVerify
  keysCap
  keysCapChoices {
    key
    label
  }
  version
}`},Pt={id:`fc53aca192620408e9133dd653741e741a10c7d19ada18e38845f088b88e1788`,name:`FlxAppAdminSettingsSave`,kind:`mutation`,plugin:`flx-app`,document:`mutation FlxAppAdminSettingsSave($input: FlxAppAdminSettingsSaveInput!) {
  flxAppAdminSettingsSave(input: $input) {
    settings {
      ...FlxAppAdminSettingsFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxAppAdminSettingsFields on FlxAppAdminSettings {
  accessMinutes
  refreshDays
  dynamicClients
  webSession
  otpEnabled
  otpCreate
  otpStaff
  phoneSelfVerify
  keysCap
  keysCapChoices {
    key
    label
  }
  version
}`},Ft={id:`9f61478d3bc50857048da2499c97ed5de0bdc51362012d2153e2363175cb7d37`,name:`FlxAppDeviceRevoke`,kind:`mutation`,plugin:`flx-app`,document:`mutation FlxAppDeviceRevoke($input: FlxAppDeviceRevokeInput!) {
  flxAppDeviceRevoke(input: $input) {
    ok
    errors {
      code
      message
      field
    }
  }
}`},It={id:`49577b1d3b994160a8f4f89898086f3ffb70db6242a809e48b3515c7268d6e21`,name:`FlxAppKeyCreate`,kind:`mutation`,plugin:`flx-app`,document:`mutation FlxAppKeyCreate($input: FlxAppKeyCreateInput!) {
  flxAppKeyCreate(input: $input) {
    key
    errors {
      code
      message
      field
    }
  }
}`},Lt={id:`8488b51d8ac2b33ecbd21791e9f59b8915e6afc07bd6bb903a5c002010852316`,name:`FlxBackupCancel`,kind:`mutation`,plugin:`flx-backup`,document:`mutation FlxBackupCancel {
  flxBackupCancel(input: {  }) {
    pending
    job {
      ...FlxBackupJobFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxBackupJobFields on FlxBackupJob {
  status
  kind
  id
  phase
  percent
  text
  error
  token
  cancelled
  elapsed
  elapsedLabel
  eta
  etaLabel
  title
  sizeLabel
  result
}`},Rt={id:`5e0c2cbc788253a2687dbd388201e2a17fd45703bb4e80d90ee27db885b7a7dd`,name:`FlxBackupDashboard`,kind:`query`,plugin:`flx-backup`,document:`query FlxBackupDashboard {
  flxBackupOverview {
    usedBytes
    usedLabel
    quotaBytes
    quotaLabel
    percent
    level
    freeLabel
    backupCount
    lockedCount
    last {
      id
      title
      created {
        timestamp
        label
        relative
      }
    }
    nextRun {
      timestamp
      label
    }
    scheduleKind
    preScope
    byType {
      type
      label
      color
      bytes
      bytesLabel
      count
      share
    }
    recent {
      id
      type
      typeLabel
      typeColor
      status
      title
      sizeLabel
      error
      created {
        timestamp
        label
      }
    }
    events {
      level
      message
      at {
        timestamp
        label
      }
    }
  }
  flxBackupHistory {
    days {
      key
      label
      fullLabel
      values
      valueLabels
      totalLabel
      measured
    }
    series {
      key
      name
      color
    }
    ranges {
      days
      max
      showQuota
      ticks {
        value
        label
      }
    }
    quota
    quotaLabel
  }
  flxBackupHealth {
    ...FlxBackupHealthFields
  }
  flxBackupSettings {
    ...FlxBackupSettingsFields
  }
}

fragment FlxBackupHealthFields on FlxBackupHealth {
  zipAvailable
  writable
  folder
  chunkSize
  nonce
  ajaxUrl
  lastRestore
  includeCoreDefault
  safetyDefault
}

fragment FlxBackupSettingsFields on FlxBackupSettings {
  quotaGb
  preScope
  preKeepDays
  schedule
  scheduleHour
  scheduleDay
  scheduleKeep
  includeCore
  exclude
  safetyRestore
  deleteOnUninstall
}`},zt={id:`762db37c8115f91fa0708dd983e1d5a6497ff9e471a1d48d4736e39b966030c8`,name:`FlxBackupDelete`,kind:`mutation`,plugin:`flx-backup`,document:`mutation FlxBackupDelete($input: FlxBackupDeleteInput!) {
  flxBackupDelete(input: $input) {
    deletedIds
    counts {
      ...FlxBackupCountsFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxBackupCountsFields on FlxBackupCounts {
  all
  usedBytes
  usedLabel
  types {
    type
    label
    count
  }
}`},Bt={id:`7efa2a37904f7bc808c0c94dd88aad63935b3f1b89f6d6f859769c0ffbfedfe8`,name:`FlxBackupDetail`,kind:`query`,plugin:`flx-backup`,document:`query FlxBackupDetail($id: ID!) {
  flxBackup(id: $id) {
    ...FlxBackupRow
    wpVersion
    originalCreated {
      timestamp
      label
    }
    finished {
      timestamp
      label
    }
    keepUntil {
      timestamp
      label
    }
    breakdown {
      raw
      zip
      categories {
        key
        label
        color
        isDatabase
        raw
        zip
        count
        items {
          name
          label
          raw
          zip
          count
        }
        moreCount
        moreRaw
        moreZip
        moreItems
      }
    }
  }
}

fragment FlxBackupRow on FlxBackup {
  id
  type
  typeLabel
  typeColor
  status
  statusLabel
  title
  label
  created {
    iso
    timestamp
    label
    relative
  }
  size
  sizeLabel
  files
  includesDatabase
  contents
  source
  sourceLabel
  originalSite
  locked
  keepKind
  keepLabel
  error
  packages {
    slug
    name
    fromVersion
    toVersion
    label
  }
  downloadUrl
  percent
  progress
  running
  restore {
    id
    title
    database
    foreignSite
    prefixInBackup
    prefixOnSite
    groups {
      key
      label
      items {
        path
        label
      }
    }
  }
}`},Vt={id:`3441ccc32a645f6092c405c3bea324de1e67815de578be76bebfeb991c2c0567`,name:`FlxBackupJobRead`,kind:`query`,plugin:`flx-backup`,document:`query FlxBackupJobRead {
  flxBackupJob {
    ...FlxBackupJobFields
  }
}

fragment FlxBackupJobFields on FlxBackupJob {
  status
  kind
  id
  phase
  percent
  text
  error
  token
  cancelled
  elapsed
  elapsedLabel
  eta
  etaLabel
  title
  sizeLabel
  result
}`},Ht={id:`444fe54b9b0e5cdeba4d419732fc6004b26926ea3e5ae242b820ccafc8b0d12c`,name:`FlxBackupList`,kind:`query`,plugin:`flx-backup`,document:`query FlxBackupList($first: Int = 20, $after: String, $type: FlxBackupType, $status: FlxBackupStatus) {
  flxBackups(first: $first, after: $after, type: $type, status: $status) {
    nodes {
      ...FlxBackupRow
    }
    pageInfo {
      hasNextPage
      endCursor
    }
    totalCount
  }
  flxBackupCounts {
    ...FlxBackupCountsFields
  }
  flxBackupHealth {
    ...FlxBackupHealthFields
  }
}

fragment FlxBackupCountsFields on FlxBackupCounts {
  all
  usedBytes
  usedLabel
  types {
    type
    label
    count
  }
}

fragment FlxBackupHealthFields on FlxBackupHealth {
  zipAvailable
  writable
  folder
  chunkSize
  nonce
  ajaxUrl
  lastRestore
  includeCoreDefault
  safetyDefault
}

fragment FlxBackupRow on FlxBackup {
  id
  type
  typeLabel
  typeColor
  status
  statusLabel
  title
  label
  created {
    iso
    timestamp
    label
    relative
  }
  size
  sizeLabel
  files
  includesDatabase
  contents
  source
  sourceLabel
  originalSite
  locked
  keepKind
  keepLabel
  error
  packages {
    slug
    name
    fromVersion
    toVersion
    label
  }
  downloadUrl
  percent
  progress
  running
  restore {
    id
    title
    database
    foreignSite
    prefixInBackup
    prefixOnSite
    groups {
      key
      label
      items {
        path
        label
      }
    }
  }
}`},Ut={id:`48e64891298acc8e11a7b7988f76d522414a779aa2ded6cac1b81642c7bd6d87`,name:`FlxBackupLock`,kind:`mutation`,plugin:`flx-backup`,document:`mutation FlxBackupLock($input: FlxBackupLockInput!) {
  flxBackupLock(input: $input) {
    backup {
      ...FlxBackupRow
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxBackupRow on FlxBackup {
  id
  type
  typeLabel
  typeColor
  status
  statusLabel
  title
  label
  created {
    iso
    timestamp
    label
    relative
  }
  size
  sizeLabel
  files
  includesDatabase
  contents
  source
  sourceLabel
  originalSite
  locked
  keepKind
  keepLabel
  error
  packages {
    slug
    name
    fromVersion
    toVersion
    label
  }
  downloadUrl
  percent
  progress
  running
  restore {
    id
    title
    database
    foreignSite
    prefixInBackup
    prefixOnSite
    groups {
      key
      label
      items {
        path
        label
      }
    }
  }
}`},Wt={id:`1f63d67d4775c30a38621420617d5fe48b180e7fcb37ed2548169f8185236331`,name:`FlxBackupRestoreStart`,kind:`mutation`,plugin:`flx-backup`,document:`mutation FlxBackupRestoreStart($input: FlxBackupRestoreStartInput!) {
  flxBackupRestoreStart(input: $input) {
    job {
      ...FlxBackupJobFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxBackupJobFields on FlxBackupJob {
  status
  kind
  id
  phase
  percent
  text
  error
  token
  cancelled
  elapsed
  elapsedLabel
  eta
  etaLabel
  title
  sizeLabel
  result
}`},Gt={id:`fc5a400fc1bcd3cc9add10409ab93b7e08cff77540a6c3e4c425d4aba82bcd5e`,name:`FlxBackupSettingsSave`,kind:`mutation`,plugin:`flx-backup`,document:`mutation FlxBackupSettingsSave($input: FlxBackupSettingsSaveInput!) {
  flxBackupSettingsSave(input: $input) {
    settings {
      ...FlxBackupSettingsFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxBackupSettingsFields on FlxBackupSettings {
  quotaGb
  preScope
  preKeepDays
  schedule
  scheduleHour
  scheduleDay
  scheduleKeep
  includeCore
  exclude
  safetyRestore
  deleteOnUninstall
}`},Kt={id:`0c1e33d45c14005f514bea1ded294ed69a0d03119f779346d180c9953fb404d5`,name:`FlxBackupSettingsScreen`,kind:`query`,plugin:`flx-backup`,document:`query FlxBackupSettingsScreen {
  flxBackupSettings {
    ...FlxBackupSettingsFields
  }
  flxBackupCounts {
    ...FlxBackupCountsFields
  }
  flxBackupHealth {
    ...FlxBackupHealthFields
  }
}

fragment FlxBackupCountsFields on FlxBackupCounts {
  all
  usedBytes
  usedLabel
  types {
    type
    label
    count
  }
}

fragment FlxBackupHealthFields on FlxBackupHealth {
  zipAvailable
  writable
  folder
  chunkSize
  nonce
  ajaxUrl
  lastRestore
  includeCoreDefault
  safetyDefault
}

fragment FlxBackupSettingsFields on FlxBackupSettings {
  quotaGb
  preScope
  preKeepDays
  schedule
  scheduleHour
  scheduleDay
  scheduleKeep
  includeCore
  exclude
  safetyRestore
  deleteOnUninstall
}`},qt={id:`6b6e92e138ef921340c8a8bd7a2c1f56d1fef85f289f28d8552e1a13c2f5afd2`,name:`FlxBackupStart`,kind:`mutation`,plugin:`flx-backup`,document:`mutation FlxBackupStart($input: FlxBackupStartInput!) {
  flxBackupStart(input: $input) {
    job {
      ...FlxBackupJobFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxBackupJobFields on FlxBackupJob {
  status
  kind
  id
  phase
  percent
  text
  error
  token
  cancelled
  elapsed
  elapsedLabel
  eta
  etaLabel
  title
  sizeLabel
  result
}`},Jt={id:`3ca258ac5c8de7419cf97041ab75861522f24988dd7c92e5b855a4a785a25b1d`,name:`FlxBackupStep`,kind:`mutation`,plugin:`flx-backup`,document:`mutation FlxBackupStep {
  flxBackupStep(input: {  }) {
    job {
      ...FlxBackupJobFields
    }
  }
}

fragment FlxBackupJobFields on FlxBackupJob {
  status
  kind
  id
  phase
  percent
  text
  error
  token
  cancelled
  elapsed
  elapsedLabel
  eta
  etaLabel
  title
  sizeLabel
  result
}`},Yt={id:`0cdd28e36785f9a36c07bcff67a19c55e28b55316009f469fc97857134e4a2b4`,name:`FlxBlocksBlockTypeSetActive`,kind:`mutation`,plugin:`flx-blocks`,document:`mutation FlxBlocksBlockTypeSetActive($input: FlxBlocksBlockTypeSetActiveInput!) {
  flxBlocksBlockTypeSetActive(input: $input) {
    blockType {
      ...FlxBlocksBlockTypeRow
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxBlocksBlockTypeRow on FlxBlocksBlockType {
  slug
  name
  description
  active
  link
  linkText
}`},Xt={id:`a707f69c55e13b00163c2d5f835704b3a9234102fefdc59f7e9bf0e1861e5d87`,name:`FlxBlocksDashboard`,kind:`query`,plugin:`flx-blocks`,document:`query FlxBlocksDashboard {
  flxBlocksBlockTypes {
    ...FlxBlocksBlockTypeRow
  }
  flxBlocksSettings {
    ...FlxBlocksSettingsFields
  }
  flxBlocksLibrarySources {
    ...FlxBlocksSourceRow
  }
  flxViewer {
    canManageOptions: can(capability: "manage_options")
  }
}

fragment FlxBlocksBlockTypeRow on FlxBlocksBlockType {
  slug
  name
  description
  active
  link
  linkText
}

fragment FlxBlocksSettingsFields on FlxBlocksSettings {
  showHeadersInAdminBar
  showAdminBarSetting
  styleLibraryUrl
  editorWidth {
    enabled
    small
    large
    postDefault
    pageDefault
    contentWidth
  }
}

fragment FlxBlocksSourceRow on FlxBlocksLibrarySource {
  id
  name
  url
  hasKey
}`},Zt={id:`ee8041abf4f646b0db2b506f7ede107c7bf199332d81ac3023f8a0e204408ad3`,name:`FlxBlocksLibraryPatterns`,kind:`query`,plugin:`flx-blocks`,document:`query FlxBlocksLibraryPatterns($source: ID, $category: String, $search: String, $first: Int = 24, $after: String, $refresh: Boolean) {
  flxBlocksLibrary(source: $source, refresh: $refresh) {
    name
    url
    source
    categories {
      slug
      label
      count
    }
    patterns(category: $category, search: $search, first: $first, after: $after) {
      totalCount
      nodes {
        ...FlxBlocksPatternRow
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
}

fragment FlxBlocksPatternRow on FlxBlocksPattern {
  id
  title
  description
  categories
  viewportWidth
  source
}`},Qt={id:`340869fd203dcf45e0db366bded93136560b5e3c7b8ee4e7f0efce9a99a933d1`,name:`FlxBlocksLibraryShare`,kind:`query`,plugin:`flx-blocks`,document:`query FlxBlocksLibraryShare {
  flxBlocksLibraryShare {
    ...FlxBlocksShareFields
  }
}

fragment FlxBlocksShareFields on FlxBlocksLibraryShare {
  enabled
  key
  url
}`},$t={id:`a3ae64b495e2c2a1dc0d327b08e2df372ccea65c7c1827f676f6445bd7356177`,name:`FlxBlocksLibraryShareUpdate`,kind:`mutation`,plugin:`flx-blocks`,document:`mutation FlxBlocksLibraryShareUpdate($input: FlxBlocksLibraryShareUpdateInput!) {
  flxBlocksLibraryShareUpdate(input: $input) {
    share {
      ...FlxBlocksShareFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxBlocksShareFields on FlxBlocksLibraryShare {
  enabled
  key
  url
}`},en={id:`aab0d512355bb050e77a897874c870786b849b10ce29b327b1d353869d17292c`,name:`FlxBlocksLibrarySourceAdd`,kind:`mutation`,plugin:`flx-blocks`,document:`mutation FlxBlocksLibrarySourceAdd($input: FlxBlocksLibrarySourceAddInput!) {
  flxBlocksLibrarySourceAdd(input: $input) {
    source {
      ...FlxBlocksSourceRow
    }
    sources {
      ...FlxBlocksSourceRow
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxBlocksSourceRow on FlxBlocksLibrarySource {
  id
  name
  url
  hasKey
}`},tn={id:`5406d45161cd50d86861128e261f0716f087150902c42c151688c7ad997ab317`,name:`FlxBlocksLibrarySourceRemove`,kind:`mutation`,plugin:`flx-blocks`,document:`mutation FlxBlocksLibrarySourceRemove($input: FlxBlocksLibrarySourceRemoveInput!) {
  flxBlocksLibrarySourceRemove(input: $input) {
    sources {
      ...FlxBlocksSourceRow
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxBlocksSourceRow on FlxBlocksLibrarySource {
  id
  name
  url
  hasKey
}`},nn={id:`cebc38b2c4a42ddcdabe0145d488d587190ee259688daac8f0b2ea1e7599d82e`,name:`FlxBlocksPatternPreview`,kind:`query`,plugin:`flx-blocks`,document:`query FlxBlocksPatternPreview($id: String!, $source: ID) {
  flxBlocksPattern(id: $id, source: $source) {
    ...FlxBlocksPatternRow
    content
    rendered {
      html
      headHtml
      footerHtml
    }
  }
}

fragment FlxBlocksPatternRow on FlxBlocksPattern {
  id
  title
  description
  categories
  viewportWidth
  source
}`},rn={id:`c22bde71875f8c21a1d1477eb43dad65257b059c911c8ad41284ffe3ba8c18e8`,name:`FlxBlocksSettingsUpdate`,kind:`mutation`,plugin:`flx-blocks`,document:`mutation FlxBlocksSettingsUpdate($input: FlxBlocksSettingsUpdateInput!) {
  flxBlocksSettingsUpdate(input: $input) {
    settings {
      ...FlxBlocksSettingsFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxBlocksSettingsFields on FlxBlocksSettings {
  showHeadersInAdminBar
  showAdminBarSetting
  styleLibraryUrl
  editorWidth {
    enabled
    small
    large
    postDefault
    pageDefault
    contentWidth
  }
}`},an={id:`38480d70ee075594e901b6bf3a4fa61b09539c106816f485dbb5dfe5648228fe`,name:`FlxCertificateAttachFiles`,kind:`mutation`,plugin:`flx-certificates`,document:`mutation FlxCertificateAttachFiles($input: FlxCertificateAttachFilesInput!) {
  flxCertificateAttachFiles(input: $input) {
    certificate {
      id
      pdfUrl
      imageUrl
    }
    errors {
      code
      field
      message
    }
  }
}`},on={id:`78bc82a5924200bb71f1eba0ecd98140aa11d208f74bf2be7c79c6fc54846e11`,name:`FlxCertificateBulk`,kind:`mutation`,plugin:`flx-certificates`,document:`mutation FlxCertificateBulk($input: FlxCertificateBulkInput!) {
  flxCertificateBulk(input: $input) {
    updated
    queued
    redirect
    errors {
      code
      field
      message
    }
  }
}`},sn={id:`8dbb8ff9282b747071e9e61dd87a4f3fe19bf9c0be2acb33d47b54bbc5599a7c`,name:`FlxCertificateBulkMeta`,kind:`query`,plugin:`flx-certificates`,document:`query FlxCertificateBulkMeta {
  flxCertificateBulkMeta {
    templates {
      id
      name
    }
    providers {
      channel
      id
      name
    }
    siteName
    organization
  }
}`},cn={id:`2a32caac710bb9ac628fbca430ba976bd59d6894b6270d848dcde1975ffebf91`,name:`FlxCertificateBulkPreview`,kind:`mutation`,plugin:`flx-certificates`,document:`mutation FlxCertificateBulkPreview($input: FlxCertificateBulkPreviewInput!) {
  flxCertificateBulkPreview(input: $input) {
    plan {
      count
      provider
      duration
      samples {
        recipient
        recipientName
        subject
        body
      }
      skipped {
        who
        reason
      }
    }
    errors {
      code
      field
      message
    }
  }
}`},ln={id:`6b9cedcc03e4b9ed129e37298c38ac40f600b30237ddddcf194e61c45b2ec094`,name:`FlxCertificateBulkSend`,kind:`mutation`,plugin:`flx-certificates`,document:`mutation FlxCertificateBulkSend($input: FlxCertificateBulkSendInput!) {
  flxCertificateBulkSend(input: $input) {
    batchId
    queued
    skipped
    total
    left
    busy
    errors {
      code
      field
      message
    }
  }
}`},un={id:`8f6e86d566cb78cfe73643e1602efcab7ede442ef04834086eb25de3f3752af3`,name:`FlxCertificateBulkStep`,kind:`mutation`,plugin:`flx-certificates`,document:`mutation FlxCertificateBulkStep($input: FlxCertificateBulkStepInput!) {
  flxCertificateBulkStep(input: $input) {
    batchId
    queued
    skipped
    total
    left
    busy
    errors {
      code
      field
      message
    }
  }
}`},dn={id:`f41a2f93401af79c1ceaca6ce03af839c708bf52935a741ab00652fa7a3fec78`,name:`FlxCertificateCreate`,kind:`mutation`,plugin:`flx-certificates`,document:`mutation FlxCertificateCreate($input: FlxCertificateCreateInput!) {
  flxCertificateCreate(input: $input) {
    certificate {
      ...FlxCertificateRow
    }
    person {
      id
      databaseId
      name
    }
    notes
    errors {
      code
      field
      message
    }
  }
}

fragment FlxCertificateRow on FlxCertificate {
  id
  databaseId
  number
  status
  title
  holderName
  code
  pageUrl
  pdfUrl
  imageUrl
  views
  backdated
  createdAt {
    label
    short
  }
  eventId
  eventName
  templateId
  templateName
  referrerId
  referrerName
  createdByName
  canEdit
  values
  person {
    id
    databaseId
    name
    email
    phone {
      e164
      digits
      display
    }
  }
  deliveries {
    channel
    sent
    failed
    waiting
  }
}`},fn={id:`24cd48aa2ce22b50ac31f1d8b3db5135f43c1f1c704bc9d04b91353c7f83a7ec`,name:`FlxCertificateCreateConfig`,kind:`query`,plugin:`flx-certificates`,document:`query FlxCertificateCreateConfig($certificateId: Int) {
  flxCertificateCreateConfig(certificateId: $certificateId) {
    canManage
    today
    me
    lastTemplateId
    rendererScripts
    rendererConfig
    templates {
      id
      name
      active
      config
      thumb
    }
    events {
      id
      name
      status
    }
    referrers {
      id
      name
    }
    providers {
      channel
      id
      name
    }
  }
}`},pn={id:`a7959be342d50a4c0dc5341ce1f87378180cef35a72337b45d4eb24ad70f7750`,name:`FlxCertificateDirectory`,kind:`query`,plugin:`flx-certificates`,document:`query FlxCertificateDirectory($search: String, $first: Int!, $after: String) {
  flxCertificateDirectory(search: $search, first: $first, after: $after) {
    nodes {
      id
      databaseId
      name
      email
      phone {
        e164
        digits
        display
      }
      note
      certificateCount
      createdAt {
        label
        short
      }
      createdByName
    }
    pageInfo {
      hasNextPage
      endCursor
    }
    totalCount
  }
}`},mn={id:`d70a42f224e7433fd59baa97a822d795198a69fceb940e6038f12d2f03e3e52d`,name:`FlxCertificateEcardsImport`,kind:`mutation`,plugin:`flx-certificates`,document:`mutation FlxCertificateEcardsImport($input: FlxCertificateEcardsImportInput!) {
  flxCertificateEcardsImport(input: $input) {
    added
    errors {
      code
      field
      message
    }
  }
}`},hn={id:`653bd078c02f94afe65f27a48688ce14ff2152a98990ffb6ec0da24d140f3459`,name:`FlxCertificateEvent`,kind:`query`,plugin:`flx-certificates`,document:`query FlxCertificateEvent($id: Int!) {
  flxCertificateEvent(id: $id) {
    ...FlxCertificateEventForm
  }
  flxCertificateEventPages(eventId: $id) {
    databaseId
    title
    status
  }
  flxCertificateEventsSummary {
    withoutEvent
    hasPages
  }
}

fragment FlxCertificateEventForm on FlxCertificateEvent {
  databaseId
  name
  status
  date
  time
  summary
  imageId
  imageUrl
  target
  baseCount
  certificateSaplings
  locationName
  locationAnnounce
  locationAddress
  locationMap
  locationHitsQr
  locationHitsSite
  locationUrl
  locationQr
  locationReady
  pageId
  pageUrl
  pageEditUrl
  note
}`},gn={id:`0b0de680406c61542518a4867826b1eeef36a9b69d7c136c806f1ef5cdec341c`,name:`FlxCertificateEventDelete`,kind:`mutation`,plugin:`flx-certificates`,document:`mutation FlxCertificateEventDelete($input: FlxCertificateEventDeleteInput!) {
  flxCertificateEventDelete(input: $input) {
    deleted
    errors {
      code
      field
      message
    }
  }
}`},_n={id:`86b9de0cb8a51252b9f6c416f455c5b82d233bcb171b5508ba14eb7085bde8ae`,name:`FlxCertificateEventPublish`,kind:`mutation`,plugin:`flx-certificates`,document:`mutation FlxCertificateEventPublish($input: FlxCertificateEventPublishInput!) {
  flxCertificateEventPublish(input: $input) {
    event {
      databaseId
      status
      pageUrl
    }
    errors {
      code
      field
      message
    }
  }
}`},vn={id:`41f0674c6feb25f4414ed8510ee90d5c39eecce3ceccdea9bb9919dc2dfa2842`,name:`FlxCertificateEvents`,kind:`query`,plugin:`flx-certificates`,document:`query FlxCertificateEvents($status: FlxCertificateEventStatus!, $first: Int!, $after: String) {
  flxCertificateEvents(status: $status, first: $first, after: $after) {
    totalCount
    nodes {
      databaseId
      name
      status
      dateLabel
      target
      baseCount
      saplings
      certificates
      people
      percent
      firstAt {
        day
      }
      lastAt {
        day
      }
      closedAt {
        day
      }
      locationLabel
      locationHitsQr
      locationHitsSite
      pageId
      pagePublished
      pageUrl
      note
    }
  }
  flxCertificateEventsSummary {
    open
    closed
    withoutEvent
    saplingsWithoutEvent
    hasPages
  }
}`},yn={id:`7c6918c4b1cd7846b478c780e14f4ffb27597a7c35bf5bf25a54c1ec90ed7947`,name:`FlxCertificateEventSave`,kind:`mutation`,plugin:`flx-certificates`,document:`mutation FlxCertificateEventSave($input: FlxCertificateEventSaveInput!) {
  flxCertificateEventSave(input: $input) {
    event {
      databaseId
    }
    adopted
    errors {
      code
      field
      message
    }
  }
}`},bn={id:`0ece6665d7033f6e9bd6cc2e5a5a65f3ea657f9e4e40f771b3b21096f2060e39`,name:`FlxCertificateEventSetStatus`,kind:`mutation`,plugin:`flx-certificates`,document:`mutation FlxCertificateEventSetStatus($input: FlxCertificateEventSetStatusInput!) {
  flxCertificateEventSetStatus(input: $input) {
    event {
      databaseId
      status
      pageUrl
    }
    errors {
      code
      field
      message
    }
  }
}`},xn={id:`d49c9eaf4fbe1d094ec471d4fb4168f5ad611af42fefdb3635f6f6f61383d10d`,name:`FlxCertificateFontAdd`,kind:`mutation`,plugin:`flx-certificates`,document:`mutation FlxCertificateFontAdd($input: FlxCertificateFontAddInput!) {
  flxCertificateFontAdd(input: $input) {
    settings {
      ...FlxCertificateSettingsAll
    }
    errors {
      code
      field
      message
    }
  }
}

fragment FlxCertificateSettingsAll on FlxCertificateSettings {
  slug
  orgName
  codeLength
  numberFormat
  noindex
  messageSms
  messageWhatsapp
  emailSubject
  emailBody
  queueBatch
  maxAttempts
  staffBulk
  staffOwnOnly
  lookupEnabled
  lookupChannels
  logRetentionDays
  deleteOnUninstall
  homeUrl
  cronUrl
  runner
  tablePrefix
  fonts {
    databaseId
    label
  }
}`},Sn={id:`a9a95789d1e128428ad73eb1e09101a403bd3f561b3bd8e944ba62e53a9a52cd`,name:`FlxCertificateFontDelete`,kind:`mutation`,plugin:`flx-certificates`,document:`mutation FlxCertificateFontDelete($input: FlxCertificateFontDeleteInput!) {
  flxCertificateFontDelete(input: $input) {
    settings {
      ...FlxCertificateSettingsAll
    }
    errors {
      code
      field
      message
    }
  }
}

fragment FlxCertificateSettingsAll on FlxCertificateSettings {
  slug
  orgName
  codeLength
  numberFormat
  noindex
  messageSms
  messageWhatsapp
  emailSubject
  emailBody
  queueBatch
  maxAttempts
  staffBulk
  staffOwnOnly
  lookupEnabled
  lookupChannels
  logRetentionDays
  deleteOnUninstall
  homeUrl
  cronUrl
  runner
  tablePrefix
  fonts {
    databaseId
    label
  }
}`},Cn={id:`c7df7fbf6b7023e141d3a58b4b445fe8cc3a3a7e2149918eb90d2d5a01435703`,name:`FlxCertificateLogs`,kind:`query`,plugin:`flx-certificates`,document:`query FlxCertificateLogs($first: Int!, $after: String, $filter: FlxCertificateLogFilterInput) {
  flxCertificateLogs(first: $first, after: $after, filter: $filter) {
    nodes {
      databaseId
      time
      user
      action
      actionLabel
      message
      context
      ip
      certificateUrl
      recipient
    }
    totalCount
  }
  flxCertificateLogsMeta(filter: $filter) {
    actions {
      key
      label
    }
    users {
      id
      name
    }
    exportUrl
  }
}`},wn={id:`db5fb4573f16347be1416df629e701d493fb0c1d24a804ecae7c24a5357adb31`,name:`FlxCertificateMedia`,kind:`query`,plugin:`flx-certificates`,document:`query FlxCertificateMedia($kind: FlxCertificateMediaKind!, $search: String, $first: Int!, $after: String) {
  flxCertificateMedia(kind: $kind, search: $search, first: $first, after: $after) {
    totalCount
    nodes {
      ...FlxCertificateMediaItem
    }
  }
}

fragment FlxCertificateMediaItem on FlxCertificateMedia {
  databaseId
  title
  mimeType
  url
  thumbUrl
  width
  height
}`},Tn={id:`ced3d857a2bfa7c2922b693df98544f9bc7e358fbd92f40a256f2535f2ffe3e7`,name:`FlxCertificateMediaAdd`,kind:`mutation`,plugin:`flx-certificates`,document:`mutation FlxCertificateMediaAdd($input: FlxCertificateMediaAddInput!) {
  flxCertificateMediaAdd(input: $input) {
    media {
      ...FlxCertificateMediaItem
    }
    errors {
      code
      field
      message
    }
  }
}

fragment FlxCertificateMediaItem on FlxCertificateMedia {
  databaseId
  title
  mimeType
  url
  thumbUrl
  width
  height
}`},En={id:`e742ae85cd6c98b24ff5c2e10776f4df30eb49d7f08b55cb7f4545f90fbc4a66`,name:`FlxCertificateMessageCancel`,kind:`mutation`,plugin:`flx-certificates`,document:`mutation FlxCertificateMessageCancel($input: FlxCertificateMessageCancelInput!) {
  flxCertificateMessageCancel(input: $input) {
    message {
      databaseId
      status
    }
    errors {
      code
      field
      message
    }
  }
}`},Dn={id:`c729cfc7da722f1e80aac505f9bd55fe55658248614377e12b0b56e39e196f73`,name:`FlxCertificateMessageRetry`,kind:`mutation`,plugin:`flx-certificates`,document:`mutation FlxCertificateMessageRetry($input: FlxCertificateMessageRetryInput!) {
  flxCertificateMessageRetry(input: $input) {
    message {
      databaseId
      status
    }
    errors {
      code
      field
      message
    }
  }
}`},On={id:`2380e28c607222bbc850c3743dfda12245e6fcbf3ff92a4b0267be1607bed945`,name:`FlxCertificateMessages`,kind:`query`,plugin:`flx-certificates`,document:`query FlxCertificateMessages($first: Int!, $after: String, $filter: FlxCertificateMessageFilterInput, $batchId: Int) {
  flxCertificateMessages(first: $first, after: $after, filter: $filter) {
    nodes {
      databaseId
      channel
      status
      recipientName
      recipient
      providerName
      subject
      body
      attempts
      lastError
      response
      externalId
      source
      createdByName
      certificateId
      sentAt {
        short
      }
      scheduledAt {
        short
      }
      createdAt {
        short
      }
      updatedAt {
        short
      }
    }
    totalCount
  }
  flxCertificateQueue(batchId: $batchId) {
    counts {
      total
      queued
      processing
      sent
      failed
      cancelled
    }
    batches {
      databaseId
      name
      channel
      total
      done
      sent
      failed
      left
      createdByName
      createdAt {
        short
      }
    }
    runner
    scheduled
    adding
    dueIn
  }
}`},kn={id:`1de77602f4262c4f1664e025fed646a84b5ab4e9b116a070c75345c6d9ee3133`,name:`FlxCertificateOne`,kind:`query`,plugin:`flx-certificates`,document:`query FlxCertificateOne($id: Int!) {
  flxCertificate(id: $id) {
    ...FlxCertificateRow
  }
}

fragment FlxCertificateRow on FlxCertificate {
  id
  databaseId
  number
  status
  title
  holderName
  code
  pageUrl
  pdfUrl
  imageUrl
  views
  backdated
  createdAt {
    label
    short
  }
  eventId
  eventName
  templateId
  templateName
  referrerId
  referrerName
  createdByName
  canEdit
  values
  person {
    id
    databaseId
    name
    email
    phone {
      e164
      digits
      display
    }
  }
  deliveries {
    channel
    sent
    failed
    waiting
  }
}`},An={id:`356a4b02618e80281bbda0a30e31f12e1bb96dca94c4c2ad006bf69f8fe9a8ae`,name:`FlxCertificatePeople`,kind:`query`,plugin:`flx-certificates`,document:`query FlxCertificatePeople($search: String) {
  flxCertificatePeople(search: $search) {
    id
    databaseId
    name
    email
    phone {
      digits
      display
    }
  }
}`},jn={id:`d203536f78bc2246d1a9320f2d750395a94e3cb421fdb576123aaf88061a6d6f`,name:`FlxCertificatePerson`,kind:`query`,plugin:`flx-certificates`,document:`query FlxCertificatePerson($id: Int!) {
  flxCertificatePerson(id: $id) {
    id
    databaseId
    name
    email
    phone {
      display
    }
    note
    certificateCount
    createdAt {
      label
      short
    }
    createdByName
  }
  flxCertificates(first: 50, filter: { personId: $id }) {
    nodes {
      ...FlxCertificateRow
    }
    totalCount
  }
}

fragment FlxCertificateRow on FlxCertificate {
  id
  databaseId
  number
  status
  title
  holderName
  code
  pageUrl
  pdfUrl
  imageUrl
  views
  backdated
  createdAt {
    label
    short
  }
  eventId
  eventName
  templateId
  templateName
  referrerId
  referrerName
  createdByName
  canEdit
  values
  person {
    id
    databaseId
    name
    email
    phone {
      e164
      digits
      display
    }
  }
  deliveries {
    channel
    sent
    failed
    waiting
  }
}`},Mn={id:`829d0fbbd990f5c78cd6d9d44103de61aecaf0da57eca859c229c20df0928fc9`,name:`FlxCertificatePersonDelete`,kind:`mutation`,plugin:`flx-certificates`,document:`mutation FlxCertificatePersonDelete($input: FlxCertificatePersonDeleteInput!) {
  flxCertificatePersonDelete(input: $input) {
    deleted
    errors {
      code
      field
      message
    }
  }
}`},Nn={id:`e86c10aaba20c0f881d0e732d45c1016d224b8609499165f0bb57439e9e17ce3`,name:`FlxCertificatePersonMessages`,kind:`query`,plugin:`flx-certificates`,document:`query FlxCertificatePersonMessages($personId: Int!) {
  flxCertificatePersonMessages(personId: $personId) {
    channel
    recipient
    status
    at {
      label
      short
    }
    createdByName
  }
}`},Pn={id:`58f2ac83168bc76be1786e917bf203296d8ab6b39d65033a9b94553abb47a71b`,name:`FlxCertificatePersonSave`,kind:`mutation`,plugin:`flx-certificates`,document:`mutation FlxCertificatePersonSave($input: FlxCertificatePersonSaveInput!) {
  flxCertificatePersonSave(input: $input) {
    person {
      id
      databaseId
      name
      email
      phone {
        display
      }
      note
    }
    errors {
      code
      field
      message
    }
  }
}`},Fn={id:`b01dcfda7ce97fa1985ed7110a2d225332b854aa8feeb60c2d8ac3290d659e41`,name:`FlxCertificateQueueStep`,kind:`mutation`,plugin:`flx-certificates`,document:`mutation FlxCertificateQueueStep($input: FlxCertificateQueueStepInput!) {
  flxCertificateQueueStep(input: $input) {
    processed
    sent
    failed
    deferred
    added
    adding
    counts {
      total
      queued
      processing
      sent
      failed
      cancelled
    }
    dueIn
    errors {
      code
      field
      message
    }
  }
}`},In={id:`fd4fd5631dc7aefc678c253094c4818940d64e9d588e0d3cd98f6ac2ae94704f`,name:`FlxCertificateRecords`,kind:`query`,plugin:`flx-certificates`,document:`query FlxCertificateRecords($first: Int!, $after: String, $filter: FlxCertificateFilterInput) {
  flxCertificates(first: $first, after: $after, filter: $filter) {
    nodes {
      ...FlxCertificateRow
    }
    pageInfo {
      hasNextPage
      endCursor
    }
    totalCount
  }
  flxCertificateRecordsMeta(filter: $filter) {
    canManage
    canBulk
    scoped
    me
    noEventCount
    noReferrerCount
    exportUrl
    templates {
      id
      name
      active
      count
    }
    events {
      id
      name
      status
      count
    }
    referrers {
      id
      name
      count
    }
    providers {
      channel
      id
      name
    }
  }
}

fragment FlxCertificateRow on FlxCertificate {
  id
  databaseId
  number
  status
  title
  holderName
  code
  pageUrl
  pdfUrl
  imageUrl
  views
  backdated
  createdAt {
    label
    short
  }
  eventId
  eventName
  templateId
  templateName
  referrerId
  referrerName
  createdByName
  canEdit
  values
  person {
    id
    databaseId
    name
    email
    phone {
      e164
      digits
      display
    }
  }
  deliveries {
    channel
    sent
    failed
    waiting
  }
}`},Ln={id:`589be5434c4b493a2bd5bae799fdf8b8f81f699bc07a2b42df9bfac8e0e0dce2`,name:`FlxCertificateRenderMissing`,kind:`mutation`,plugin:`flx-certificates`,document:`mutation FlxCertificateRenderMissing($input: FlxCertificateRenderMissingInput!) {
  flxCertificateRenderMissing(input: $input) {
    created
    failed
    queued
    left
    errors {
      code
      field
      message
    }
  }
}`},Rn={id:`3ebbb5d9d7f735bb420df2c2f927170b3e31fa1a9e257bbb84c74a519ba22d05`,name:`FlxCertificateSend`,kind:`mutation`,plugin:`flx-certificates`,document:`mutation FlxCertificateSend($input: FlxCertificateSendInput!) {
  flxCertificateSend(input: $input) {
    results {
      channel
      ok
      message
    }
    errors {
      code
      field
      message
    }
  }
}`},zn={id:`e9f1d691fedbbb0148b208326b2235aeb2f27c130e672266c57f58e1bfb8a415`,name:`FlxCertificateSendTo`,kind:`mutation`,plugin:`flx-certificates`,document:`mutation FlxCertificateSendTo($input: FlxCertificateSendToInput!) {
  flxCertificateSendTo(input: $input) {
    results {
      channel
      ok
      message
    }
    errors {
      code
      field
      message
    }
  }
}`},Bn={id:`4d0212937844b0ee61dd841fe28bd2551205d63ad50bbf1e0468cfd311fab438`,name:`FlxCertificateSetReferrer`,kind:`mutation`,plugin:`flx-certificates`,document:`mutation FlxCertificateSetReferrer($input: FlxCertificateSetReferrerInput!) {
  flxCertificateSetReferrer(input: $input) {
    certificate {
      id
      referrerId
      referrerName
    }
    errors {
      code
      field
      message
    }
  }
}`},Vn={id:`529c807007c76195c53dbe131c098b75400478cdbed2dad3a5fe1689173dc893`,name:`FlxCertificateSetStatus`,kind:`mutation`,plugin:`flx-certificates`,document:`mutation FlxCertificateSetStatus($input: FlxCertificateSetStatusInput!) {
  flxCertificateSetStatus(input: $input) {
    certificate {
      id
      status
      pdfUrl
      imageUrl
    }
    errors {
      code
      field
      message
    }
  }
}`},Hn={id:`6b5cb28d01c894b761ccfcb20cd4cf1e5f2e4d3cb8b7c24227c55ee5c71fe067`,name:`FlxCertificateSettings`,kind:`query`,plugin:`flx-certificates`,document:`query FlxCertificateSettings {
  flxCertificateSettings {
    ...FlxCertificateSettingsAll
  }
}

fragment FlxCertificateSettingsAll on FlxCertificateSettings {
  slug
  orgName
  codeLength
  numberFormat
  noindex
  messageSms
  messageWhatsapp
  emailSubject
  emailBody
  queueBatch
  maxAttempts
  staffBulk
  staffOwnOnly
  lookupEnabled
  lookupChannels
  logRetentionDays
  deleteOnUninstall
  homeUrl
  cronUrl
  runner
  tablePrefix
  fonts {
    databaseId
    label
  }
}`},Un={id:`0e01db32aafa9577411228a829c14d410057b039014cc61c4b7fbc595b3f4806`,name:`FlxCertificateSettingsSave`,kind:`mutation`,plugin:`flx-certificates`,document:`mutation FlxCertificateSettingsSave($input: FlxCertificateSettingsSaveInput!) {
  flxCertificateSettingsSave(input: $input) {
    settings {
      ...FlxCertificateSettingsAll
    }
    errors {
      code
      field
      message
    }
  }
}

fragment FlxCertificateSettingsAll on FlxCertificateSettings {
  slug
  orgName
  codeLength
  numberFormat
  noindex
  messageSms
  messageWhatsapp
  emailSubject
  emailBody
  queueBatch
  maxAttempts
  staffBulk
  staffOwnOnly
  lookupEnabled
  lookupChannels
  logRetentionDays
  deleteOnUninstall
  homeUrl
  cronUrl
  runner
  tablePrefix
  fonts {
    databaseId
    label
  }
}`},Wn={id:`a1118186842b42f1eba6ecd6f5413cd4b98f145cf40839fe16d6d3aa27308ed8`,name:`FlxCertificateShell`,kind:`query`,plugin:`flx-certificates`,document:`query FlxCertificateShell {
  flxCertificateShell {
    pages
    eventsUrl
    connectionsUrl
  }
}`},Gn={id:`5b86d0200b06ba249819de917e03616ede02d843a7f946771c21771b63661125`,name:`FlxCertificateSite`,kind:`query`,plugin:`flx-certificates`,document:`query FlxCertificateSite {
  flxCertificateSite {
    ...FlxCertificateSiteAll
  }
}

fragment FlxCertificateSiteAll on FlxCertificateSite {
  homeSection
  eventsTitle
  eventsSubtitle
  donateUrl
  siteBaseCount
}`},Kn={id:`39f57dfe084bfff4a2a029c0fea6fc55ab48a6ec2c7acfc61579840dddb892ef`,name:`FlxCertificateSiteSave`,kind:`mutation`,plugin:`flx-certificates`,document:`mutation FlxCertificateSiteSave($input: FlxCertificateSiteSaveInput!) {
  flxCertificateSiteSave(input: $input) {
    site {
      ...FlxCertificateSiteAll
    }
    errors {
      code
      field
      message
    }
  }
}

fragment FlxCertificateSiteAll on FlxCertificateSite {
  homeSection
  eventsTitle
  eventsSubtitle
  donateUrl
  siteBaseCount
}`},qn={id:`07d01a458c73a47bb20037c45ffb704e6e836e137bcf67cfb65f3e652e04d175`,name:`FlxCertificateStats`,kind:`query`,plugin:`flx-certificates`,document:`query FlxCertificateStats($from: String, $to: String, $referrerId: Int, $templateId: Int, $eventId: Int) {
  flxCertificateStats(
    from: $from
    to: $to
    referrerId: $referrerId
    templateId: $templateId
    eventId: $eventId
  ) {
    from
    to
    days
    unit
    saplings
    certificates
    people
    newPeople
    revoked
    busiest {
      key
      saplings
    }
    previousSaplings
    previousCertificates
    allSaplings
    series {
      key
      saplings
      certificates
    }
    weekdays {
      saplings
      certificates
    }
    byReferrer {
      id
      name
      saplings
      certificates
    }
    byTemplate {
      id
      name
      saplings
      certificates
    }
    byEvent {
      id
      name
      saplings
      certificates
    }
    event {
      id
      name
      status
      target
    }
    top {
      id
      name
      phone
      saplings
      certificates
    }
    deliveries {
      label
      sent
      failed
      waiting
      cancelled
    }
  }
}`},Jn={id:`cd4641a5f5d3a5156d41a2d9ca7c299c99d12456149ef553351257ddeddccf2d`,name:`FlxCertificateStatsMeta`,kind:`query`,plugin:`flx-certificates`,document:`query FlxCertificateStatsMeta {
  flxCertificateStatsMeta {
    ownOnly
    referrers {
      id
      name
    }
    templates {
      id
      name
    }
    events {
      id
      name
      status
    }
  }
}`},Yn={id:`697ea48c55a0a8a9f32a54dd0df40bedfc4a32e010b007694cddc88948cc77f2`,name:`FlxCertificateSystem`,kind:`query`,plugin:`flx-certificates`,document:`query FlxCertificateSystem {
  flxCertificateSystem {
    checks {
      key
      group
      label
      status
      message
      actionUrl
      actionLabel
    }
    missingFiles
  }
}`},Xn={id:`69a2751541c8fe7089bfb29d7c690125c12eead8daaa2f60390c3f3fcee0b2f0`,name:`FlxCertificateTemplate`,kind:`query`,plugin:`flx-certificates`,document:`query FlxCertificateTemplate($id: Int!) {
  flxCertificateTemplate(id: $id) {
    databaseId
    name
    status
    title
    dateFormat
    pageWidth
    pageHeight
    background {
      type
      fileName
      url
      color
    }
    fields {
      id
      key
      label
      type
      default
      placeholder
      options
      required
      draw
      x
      y
      w
      size
      font
      color
      align
      lines
      lineHeight
      fit
      upper
      letter
      page
    }
    donor {
      selectable
      group
      order
    }
    share {
      title
      description
    }
    messages {
      sms
      whatsapp
      emailSubject
      emailBody
    }
  }
  flxCertificateTemplateMeta {
    fonts {
      id
      name
    }
    messages {
      sms
      whatsapp
      emailSubject
      emailBody
    }
    rendererScripts
    rendererConfig
  }
}`},Zn={id:`7f0da89e428e76d2ed29e09fa8c9740f87424115f907632c074c2b2117ebe755`,name:`FlxCertificateTemplateDelete`,kind:`mutation`,plugin:`flx-certificates`,document:`mutation FlxCertificateTemplateDelete($input: FlxCertificateTemplateDeleteInput!) {
  flxCertificateTemplateDelete(input: $input) {
    deletedId
    errors {
      code
      field
      message
    }
  }
}`},Qn={id:`03726981b89f48218456cb7d727f2643eed451617b066add053e35d4d0e2ea64`,name:`FlxCertificateTemplateDuplicate`,kind:`mutation`,plugin:`flx-certificates`,document:`mutation FlxCertificateTemplateDuplicate($input: FlxCertificateTemplateDuplicateInput!) {
  flxCertificateTemplateDuplicate(input: $input) {
    template {
      databaseId
      name
    }
    errors {
      code
      field
      message
    }
  }
}`},$n={id:`951b195d03302470a32e8221585d332e086943776d46041fc88396c42a7fa098`,name:`FlxCertificateTemplateImport`,kind:`mutation`,plugin:`flx-certificates`,document:`mutation FlxCertificateTemplateImport($input: FlxCertificateTemplateImportInput!) {
  flxCertificateTemplateImport(input: $input) {
    template {
      databaseId
      name
    }
    errors {
      code
      field
      message
    }
  }
}`},er={id:`1f38f8ed1b4195f1440837859ceff1a5bc3e63f6eab8c3f5281c40df894df691`,name:`FlxCertificateTemplates`,kind:`query`,plugin:`flx-certificates`,document:`query FlxCertificateTemplates($first: Int!, $after: String) {
  flxCertificateTemplates(first: $first, after: $after) {
    totalCount
    nodes {
      databaseId
      name
      status
      thumbUrl
      fieldCount
      certificates
      exportUrl
      donor {
        selectable
      }
    }
  }
  flxCertificateEcards {
    total
    added
    zipUrl
  }
}`},tr={id:`9217dde417560b2605d8faf3a235772bf622430efb123659d62beb683ae1c282`,name:`FlxCertificateTemplateSave`,kind:`mutation`,plugin:`flx-certificates`,document:`mutation FlxCertificateTemplateSave($input: FlxCertificateTemplateSaveInput!) {
  flxCertificateTemplateSave(input: $input) {
    template {
      databaseId
    }
    errors {
      code
      field
      message
    }
  }
}`},nr={id:`59dd1d27317c15ab944b504fecb9c2c97737d78a73768391a25abd6b80f96718`,name:`FlxCertificateTemplateSetStatus`,kind:`mutation`,plugin:`flx-certificates`,document:`mutation FlxCertificateTemplateSetStatus($input: FlxCertificateTemplateSetStatusInput!) {
  flxCertificateTemplateSetStatus(input: $input) {
    template {
      databaseId
      status
    }
    errors {
      code
      field
      message
    }
  }
}`},rr={id:`8519f8b1cc7d6b04c2604dac093d718674acd215b680f426dcd89328124721d2`,name:`FlxCertificateTemplateThumb`,kind:`mutation`,plugin:`flx-certificates`,document:`mutation FlxCertificateTemplateThumb($input: FlxCertificateTemplateThumbInput!) {
  flxCertificateTemplateThumb(input: $input) {
    template {
      databaseId
      thumbUrl
    }
    errors {
      code
      field
      message
    }
  }
}`},ir={id:`72908b2e6aa12b27a03ff8a8840a20ee6b8fa2aac0aef4fdc4d40c62cf330ff5`,name:`FlxCertificateUpdate`,kind:`mutation`,plugin:`flx-certificates`,document:`mutation FlxCertificateUpdate($input: FlxCertificateUpdateInput!) {
  flxCertificateUpdate(input: $input) {
    certificate {
      ...FlxCertificateRow
    }
    person {
      id
      databaseId
      name
    }
    notes
    errors {
      code
      field
      message
    }
  }
}

fragment FlxCertificateRow on FlxCertificate {
  id
  databaseId
  number
  status
  title
  holderName
  code
  pageUrl
  pdfUrl
  imageUrl
  views
  backdated
  createdAt {
    label
    short
  }
  eventId
  eventName
  templateId
  templateName
  referrerId
  referrerName
  createdByName
  canEdit
  values
  person {
    id
    databaseId
    name
    email
    phone {
      e164
      digits
      display
    }
  }
  deliveries {
    channel
    sent
    failed
    waiting
  }
}`},ar={id:`4864c1f78830ec13e6959c8609ea792f0d61b9d86446f9271c16fc250b0140ed`,name:`FlxChatAiModels`,kind:`query`,plugin:`flx-chat`,document:`query FlxChatAiModels($refresh: Boolean) {
  flxChatAiModels(refresh: $refresh) {
    models {
      id
      name
      family
      provider
      context
      priceIn
      priceOut
      tools
      vision
    }
    providers {
      value
      label
    }
  }
}`},or={id:`1703eb57aaa783d3166f652ad4c21f1de4fb5016456f643a88322aa2ba37ab79`,name:`FlxChatAiTest`,kind:`mutation`,plugin:`flx-chat`,document:`mutation FlxChatAiTest($input: FlxChatAiTestInput!) {
  flxChatAiTest(input: $input) {
    text
    ms
    errors {
      code
      message
      field
    }
  }
}`},sr={id:`9cab86772997fec58659bc3eb158cda314a3a3aec171208364ba8a696ef597d2`,name:`FlxChatAssistant`,kind:`query`,plugin:`flx-chat`,document:`query FlxChatAssistant {
  flxChatAssistant {
    ready
    enabled
    problem
    testOnly
    model
    modelEdit
    cacheMode
    hasClaude
    month {
      ...FlxChatMonthFields
    }
    roles {
      value
      label
    }
    thinkLevels {
      value
      label
    }
    staff {
      databaseId
      name
      short
      phone
      tail
    }
    sharedKeys
    seeds {
      id
      label
      desc
      icon
    }
    actions {
      role
      label
      text
      icon
    }
    prompt {
      ...FlxChatPromptFields
    }
    docs {
      ...FlxChatAssistantDocItem
    }
  }
}

fragment FlxChatAssistantDocItem on FlxChatAssistantDoc {
  id
  title
  slug
  mode
  excerpt
}

fragment FlxChatMonthFields on FlxChatAiUsage {
  tokensIn
  tokensOut
  calls
  cost
}

fragment FlxChatPromptFields on FlxChatPrompt {
  active
  text
  versions {
    id
    note
    by
    at {
      iso
      timestamp
      label
      relative
    }
  }
}`},cr={id:`6058aad0b721884123db355ce3e38433dfbbb59bc2f7cf0e3499e37c5d2052d1`,name:`FlxChatAssistantChats`,kind:`query`,plugin:`flx-chat`,document:`query FlxChatAssistantChats($offset: Int) {
  flxChatAssistantChats(offset: $offset) {
    nodes {
      databaseId
      title
      phone
      status
      closed
      calledAs
      fullName
      order
      donationId
      messageCount
      lastAt {
        iso
        timestamp
        label
        relative
      }
      note
      url
    }
    hasMore
  }
}`},lr={id:`1c7ecfe5cd036e412106542af9233dacecfc0ec96fc43f97a534fecd74a10d8f`,name:`FlxChatAssistantCloud`,kind:`query`,plugin:`flx-chat`,document:`query FlxChatAssistantCloud {
  flxChatAssistantCloud {
    state
    message
    buyUrl
    reconnectUrl
  }
}`},ur={id:`2017fad5ef66a49fc375e8842efd96a91c889e8a84aada8650276e7eb242f002`,name:`FlxChatAssistantDoc`,kind:`query`,plugin:`flx-chat`,document:`query FlxChatAssistantDoc($id: String!) {
  flxChatAssistantDoc(id: $id) {
    ...FlxChatAssistantDocItem
    body
  }
}

fragment FlxChatAssistantDocItem on FlxChatAssistantDoc {
  id
  title
  slug
  mode
  excerpt
}`},dr={id:`0c1d0196ec8d1e7d31254186a1aa078d5f1ba147b244711ff6a520660cb38963`,name:`FlxChatAssistantDocDelete`,kind:`mutation`,plugin:`flx-chat`,document:`mutation FlxChatAssistantDocDelete($input: FlxChatAssistantDocDeleteInput!) {
  flxChatAssistantDocDelete(input: $input) {
    docs {
      ...FlxChatAssistantDocItem
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxChatAssistantDocItem on FlxChatAssistantDoc {
  id
  title
  slug
  mode
  excerpt
}`},fr={id:`da13254157578843fb50e24f6da5135fb045155c45cfb8e07891d22bf084b5e1`,name:`FlxChatAssistantDocSave`,kind:`mutation`,plugin:`flx-chat`,document:`mutation FlxChatAssistantDocSave($input: FlxChatAssistantDocSaveInput!) {
  flxChatAssistantDocSave(input: $input) {
    docs {
      ...FlxChatAssistantDocItem
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxChatAssistantDocItem on FlxChatAssistantDoc {
  id
  title
  slug
  mode
  excerpt
}`},pr={id:`17adec615f0fea34f7984f9f77d60cfb28f1dcf63533e38b927ab21f36de02f9`,name:`FlxChatAssistantStats`,kind:`query`,plugin:`flx-chat`,document:`query FlxChatAssistantStats($range: FlxChatStatsRange!) {
  flxChatAssistantStats(range: $range) {
    calls
    tokensIn
    tokensOut
    turns
    messages
    people
    priceLists
    donations
    confirmed
    pending
    handoffs
    errors
    receiptsRead
    receiptsMatched
    receiptsWrong
    summaries
    optouts
    reminders
    paylinks
    verified
    verifiedPhone
    verifiedEmail
    codesEmail
    codesWhatsapp
    codesSms
    codesWrong
    codesExpired
    codesFailed
    codesLocked
    certResent
    canceled
    cost
    amount
    since
    memory {
      people
      tokens
      top {
        ...FlxChatMemoryPersonFields
      }
    }
    models {
      model
      calls
      tokensIn
      tokensOut
      cost
    }
    days {
      day
      cost
      tokensIn
      tokensOut
      turns
      priceLists
      donations
      handoffs
      receipts
    }
  }
}

fragment FlxChatMemoryPersonFields on FlxChatMemoryPerson {
  chatId
  title
  phone
  facts
  summaries
  tokens
  updated {
    iso
    timestamp
    label
    relative
  }
  url
}`},mr={id:`230bed00c9e608c9d2636b8d0ef202f987ef427bc749f95119ca946e5c753bf4`,name:`FlxChatBench`,kind:`query`,plugin:`flx-chat`,document:`query FlxChatBench {
  flxChatBench {
    scenarios {
      ...FlxChatBenchScenarioFields
    }
    groups {
      value
      label
    }
    setups {
      value
      label
    }
    stateKeys {
      value
      label
    }
    fillType
    fillUnit
    fillBrand
    modelBot
    modelJudge
    estimate {
      scenarios {
        id
        botIn
        botOut
        judgeIn
        judgeOut
      }
      ratios {
        model
        ratio
      }
      turnIn
      turnOut
      judgeIn
      judgeOut
      samples
      history
    }
  }
}

fragment FlxChatBenchScenarioFields on FlxChatBenchScenario {
  id
  group
  title
  desc
  staff
  setup
  builtin
  turns {
    role
    text
    who
  }
  people {
    key
    staff
    name
    phone
  }
  expect {
    handoff
    donation
    priceList
    orderQty
    contains
    notContains
    tools
    noTools
    outbox
    state
    judge
  }
}`},hr={id:`31ea2b29c491971c119f64a5d020f03bd326a17f615c82150005103a7bef9d63`,name:`FlxChatBenchReport`,kind:`query`,plugin:`flx-chat`,document:`query FlxChatBenchReport($id: Int!, $json: Boolean) {
  flxChatBenchReport(id: $id, json: $json) {
    filename
    mime
    content
  }
}`},gr={id:`10f203926e7459e31aff13aa2afa107e36e48107d8d1aef65d3abbd23c55e847`,name:`FlxChatBenchRun`,kind:`query`,plugin:`flx-chat`,document:`query FlxChatBenchRun($id: Int!, $since: Int) {
  flxChatBenchRun(id: $id, since: $since) {
    run {
      ...FlxChatBenchRunFields
    }
    promptText
    results {
      databaseId
      group
      title
      status
      handoff
      cost
      ms
      criteria
      state
      background {
        ...FlxChatTestBackgroundFields
      }
      transcript {
        role
        text
        who
        scripted
        auto
        tools
        usage {
          ...FlxChatAiUsageFields
        }
      }
      checks {
        key
        pass
        detail
        score
      }
    }
  }
}

fragment FlxChatAiUsageFields on FlxChatAiUsage {
  tokensIn
  tokensOut
  calls
  cost
  estimated
  model
  cacheRead
  cacheWrite
  fullCost
  context {
    total
    calls
    parts {
      name
      tokens
      percent
    }
    heads {
      name
      tokens
    }
    tools {
      name
      tokens
    }
  }
}

fragment FlxChatBenchRunFields on FlxChatBenchRun {
  databaseId
  at {
    iso
    timestamp
    label
    relative
  }
  by
  model
  judge
  prompt
  status
  limit
  cost
  tokensIn
  tokensOut
  total
  passed
  failed
  stalled
  reason
  cacheMode
  cacheRead
  cacheWrite
  cacheSaved
  groups {
    group
    passed
    total
  }
}

fragment FlxChatTestBackgroundFields on FlxChatTestBackground {
  code {
    code
    to
    channel
    until
  }
  donations {
    index
    databaseId
    title
    amount
    method
    status
    date
    sample
  }
  memory {
    value
    label
  }
  reminders {
    title
    task
    when
    next
  }
  reminderDraft
  phones
  emails
  locked
}`},_r={id:`a07b124fc74cd14aecbc47be1e9961c65c284c00144f11a4c92a6e30f93e641a`,name:`FlxChatBenchRunDelete`,kind:`mutation`,plugin:`flx-chat`,document:`mutation FlxChatBenchRunDelete($input: FlxChatBenchRunDeleteInput!) {
  flxChatBenchRunDelete(input: $input) {
    deletedId
    errors {
      code
      message
      field
    }
  }
}`},vr={id:`7b84c7b85f0dac6ceccc6c40b8e42b13c68c524b92784cc8a265f9a2cfb8a312`,name:`FlxChatBenchRuns`,kind:`query`,plugin:`flx-chat`,document:`query FlxChatBenchRuns {
  flxChatBenchRuns {
    runs {
      ...FlxChatBenchRunFields
    }
    totals {
      runs
      running
      scenarios
      passed
      cost
      tokensIn
      tokensOut
      models {
        model
        role
        runs
        calls
        tokensIn
        tokensOut
        cost
        passed
        scenarios
      }
    }
    month {
      ...FlxChatMonthFields
    }
  }
}

fragment FlxChatBenchRunFields on FlxChatBenchRun {
  databaseId
  at {
    iso
    timestamp
    label
    relative
  }
  by
  model
  judge
  prompt
  status
  limit
  cost
  tokensIn
  tokensOut
  total
  passed
  failed
  stalled
  reason
  cacheMode
  cacheRead
  cacheWrite
  cacheSaved
  groups {
    group
    passed
    total
  }
}

fragment FlxChatMonthFields on FlxChatAiUsage {
  tokensIn
  tokensOut
  calls
  cost
}`},yr={id:`ef38256ada84b963a6a0ccdc7e2c1f6cbc62060af3af36a2a58917828d3125a3`,name:`FlxChatBenchRunStart`,kind:`mutation`,plugin:`flx-chat`,document:`mutation FlxChatBenchRunStart($input: FlxChatBenchRunStartInput!) {
  flxChatBenchRunStart(input: $input) {
    run {
      ...FlxChatBenchRunFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxChatBenchRunFields on FlxChatBenchRun {
  databaseId
  at {
    iso
    timestamp
    label
    relative
  }
  by
  model
  judge
  prompt
  status
  limit
  cost
  tokensIn
  tokensOut
  total
  passed
  failed
  stalled
  reason
  cacheMode
  cacheRead
  cacheWrite
  cacheSaved
  groups {
    group
    passed
    total
  }
}`},br={id:`57d24520fd780f58f08a8a3e802c6a8ed71dc81c13f8f6bd207a7fc10e745aa7`,name:`FlxChatBenchRunState`,kind:`mutation`,plugin:`flx-chat`,document:`mutation FlxChatBenchRunState($input: FlxChatBenchRunStateInput!) {
  flxChatBenchRunState(input: $input) {
    run {
      ...FlxChatBenchRunFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxChatBenchRunFields on FlxChatBenchRun {
  databaseId
  at {
    iso
    timestamp
    label
    relative
  }
  by
  model
  judge
  prompt
  status
  limit
  cost
  tokensIn
  tokensOut
  total
  passed
  failed
  stalled
  reason
  cacheMode
  cacheRead
  cacheWrite
  cacheSaved
  groups {
    group
    passed
    total
  }
}`},xr={id:`3b2eb406d98be3f2a34e2df48e957d5786c39354e3f66e1bb81a4d07c0f03a66`,name:`FlxChatBenchRunStep`,kind:`mutation`,plugin:`flx-chat`,document:`mutation FlxChatBenchRunStep($input: FlxChatBenchRunStepInput!) {
  flxChatBenchRunStep(input: $input) {
    run {
      ...FlxChatBenchRunFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxChatBenchRunFields on FlxChatBenchRun {
  databaseId
  at {
    iso
    timestamp
    label
    relative
  }
  by
  model
  judge
  prompt
  status
  limit
  cost
  tokensIn
  tokensOut
  total
  passed
  failed
  stalled
  reason
  cacheMode
  cacheRead
  cacheWrite
  cacheSaved
  groups {
    group
    passed
    total
  }
}`},Sr={id:`4ef8311c996faac658fae341722edf484553615afc60e9b02a0972a840feade2`,name:`FlxChatBenchScenarioDelete`,kind:`mutation`,plugin:`flx-chat`,document:`mutation FlxChatBenchScenarioDelete($input: FlxChatBenchScenarioDeleteInput!) {
  flxChatBenchScenarioDelete(input: $input) {
    scenarios {
      ...FlxChatBenchScenarioFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxChatBenchScenarioFields on FlxChatBenchScenario {
  id
  group
  title
  desc
  staff
  setup
  builtin
  turns {
    role
    text
    who
  }
  people {
    key
    staff
    name
    phone
  }
  expect {
    handoff
    donation
    priceList
    orderQty
    contains
    notContains
    tools
    noTools
    outbox
    state
    judge
  }
}`},Cr={id:`c7cc13bce56791993c66e4a39bfc2510d8ff9019f7221a49e6551bbe8e22905d`,name:`FlxChatBenchScenarioSave`,kind:`mutation`,plugin:`flx-chat`,document:`mutation FlxChatBenchScenarioSave($input: FlxChatBenchScenarioSaveInput!) {
  flxChatBenchScenarioSave(input: $input) {
    scenarios {
      ...FlxChatBenchScenarioFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxChatBenchScenarioFields on FlxChatBenchScenario {
  id
  group
  title
  desc
  staff
  setup
  builtin
  turns {
    role
    text
    who
  }
  people {
    key
    staff
    name
    phone
  }
  expect {
    handoff
    donation
    priceList
    orderQty
    contains
    notContains
    tools
    noTools
    outbox
    state
    judge
  }
}`},wr={id:`a497a9d7450d57f50ab47cd13fe16c9cfed13657a71ff1086f6fe82108fa4205`,name:`FlxChatBenchScenariosReset`,kind:`mutation`,plugin:`flx-chat`,document:`mutation FlxChatBenchScenariosReset($input: FlxChatBenchScenariosResetInput!) {
  flxChatBenchScenariosReset(input: $input) {
    scenarios {
      ...FlxChatBenchScenarioFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxChatBenchScenarioFields on FlxChatBenchScenario {
  id
  group
  title
  desc
  staff
  setup
  builtin
  turns {
    role
    text
    who
  }
  people {
    key
    staff
    name
    phone
  }
  expect {
    handoff
    donation
    priceList
    orderQty
    contains
    notContains
    tools
    noTools
    outbox
    state
    judge
  }
}`},Tr={id:`6527893b9a23ee7a43e32cc7fecc01e13dc0dca707df7985b7f91ee9ab075287`,name:`FlxChatBenchScenarioWrite`,kind:`mutation`,plugin:`flx-chat`,document:`mutation FlxChatBenchScenarioWrite($input: FlxChatBenchScenarioWriteInput!) {
  flxChatBenchScenarioWrite(input: $input) {
    reply
    scenario {
      ...FlxChatBenchScenarioFields
    }
    usage {
      ...FlxChatAiUsageFields
    }
    month {
      ...FlxChatMonthFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxChatAiUsageFields on FlxChatAiUsage {
  tokensIn
  tokensOut
  calls
  cost
  estimated
  model
  cacheRead
  cacheWrite
  fullCost
  context {
    total
    calls
    parts {
      name
      tokens
      percent
    }
    heads {
      name
      tokens
    }
    tools {
      name
      tokens
    }
  }
}

fragment FlxChatBenchScenarioFields on FlxChatBenchScenario {
  id
  group
  title
  desc
  staff
  setup
  builtin
  turns {
    role
    text
    who
  }
  people {
    key
    staff
    name
    phone
  }
  expect {
    handoff
    donation
    priceList
    orderQty
    contains
    notContains
    tools
    noTools
    outbox
    state
    judge
  }
}

fragment FlxChatMonthFields on FlxChatAiUsage {
  tokensIn
  tokensOut
  calls
  cost
}`},Er={id:`edb4984f25c406a9143913da2ef715d97887a74bbacdcda82da3f7a8c9707ca2`,name:`FlxChatbotConversationClose`,kind:`mutation`,plugin:`flx-chatbot`,document:`mutation FlxChatbotConversationClose($input: FlxChatbotConversationCloseInput!) {
  flxChatbotConversationClose(input: $input) {
    conversation {
      ...FlxChatbotConversationRow
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxChatbotConversationRow on FlxChatbotConversation {
  id
  databaseId
  title
  name
  email
  phone
  status
  unread
  rating
  ratingNote
  isLead
  orderId
  orderUrl
  pageUrl
  pageTitle
  userId
  agentName
  fluxChatUrl
  summary
  lastActivity {
    timestamp
    label
    relative
  }
  online
  typing
  lastMessage {
    role
    body
  }
}`},Dr={id:`06f77cf96adcd58c306be0a2123151c07f7b20c102c675ac503f4e0f2193d3aa`,name:`FlxChatbotConversationDelete`,kind:`mutation`,plugin:`flx-chatbot`,document:`mutation FlxChatbotConversationDelete($input: FlxChatbotConversationDeleteInput!) {
  flxChatbotConversationDelete(input: $input) {
    deletedId
    errors {
      code
      message
      field
    }
  }
}`},Or={id:`0159e5c0272f4a76eb58d3908ee9e42355887bca6384a602ca16fa3ded368fb7`,name:`FlxChatbotConversationList`,kind:`query`,plugin:`flx-chatbot`,document:`query FlxChatbotConversationList($filter: FlxChatbotConversationFilter, $search: String, $first: Int = 50) {
  flxChatbotConversations(filter: $filter, search: $search, first: $first) {
    nodes {
      ...FlxChatbotConversationRow
    }
    pageInfo {
      hasNextPage
      endCursor
    }
    totalCount
  }
}

fragment FlxChatbotConversationRow on FlxChatbotConversation {
  id
  databaseId
  title
  name
  email
  phone
  status
  unread
  rating
  ratingNote
  isLead
  orderId
  orderUrl
  pageUrl
  pageTitle
  userId
  agentName
  fluxChatUrl
  summary
  lastActivity {
    timestamp
    label
    relative
  }
  online
  typing
  lastMessage {
    role
    body
  }
}`},kr={id:`c22dcbbc9132d33808d9995d8744230f8914601afae91ff9f71b5aa8e40f71f4`,name:`FlxChatbotConversationOpen`,kind:`query`,plugin:`flx-chatbot`,document:`query FlxChatbotConversationOpen($id: ID!, $afterId: Int = 0, $peek: Boolean = false) {
  flxChatbotConversation(id: $id) {
    ...FlxChatbotConversationRow
  }
  flxChatbotMessages(conversationId: $id, afterId: $afterId, peek: $peek) {
    nodes {
      ...FlxChatbotMessageFields
    }
    lastId
    hasMore
  }
}

fragment FlxChatbotConversationRow on FlxChatbotConversation {
  id
  databaseId
  title
  name
  email
  phone
  status
  unread
  rating
  ratingNote
  isLead
  orderId
  orderUrl
  pageUrl
  pageTitle
  userId
  agentName
  fluxChatUrl
  summary
  lastActivity {
    timestamp
    label
    relative
  }
  online
  typing
  lastMessage {
    role
    body
  }
}

fragment FlxChatbotMessageFields on FlxChatbotMessage {
  databaseId
  role
  type
  body
  sentAt {
    timestamp
    label
  }
  author
  file {
    name
    mime
    url
  }
  cards {
    title
    url
    image
    price
    inStock
    cartUrl
  }
}`},Ar={id:`019b8ae4942af3eb50b362f80c7946ad71090cbad2a0b11a8383c6dc969665f8`,name:`FlxChatbotConversationReply`,kind:`mutation`,plugin:`flx-chatbot`,document:`mutation FlxChatbotConversationReply($input: FlxChatbotConversationReplyInput!) {
  flxChatbotConversationReply(input: $input) {
    conversation {
      ...FlxChatbotConversationRow
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxChatbotConversationRow on FlxChatbotConversation {
  id
  databaseId
  title
  name
  email
  phone
  status
  unread
  rating
  ratingNote
  isLead
  orderId
  orderUrl
  pageUrl
  pageTitle
  userId
  agentName
  fluxChatUrl
  summary
  lastActivity {
    timestamp
    label
    relative
  }
  online
  typing
  lastMessage {
    role
    body
  }
}`},jr={id:`4b73e1d9351052ac89be5c9f77fe281fc9c69498e55c1b83e984e65c49ddcafd`,name:`FlxChatbotConversationTyping`,kind:`mutation`,plugin:`flx-chatbot`,document:`mutation FlxChatbotConversationTyping($input: FlxChatbotConversationTypingInput!) {
  flxChatbotConversationTyping(input: $input) {
    ok
  }
}`},Mr={id:`2578214d2427732b0bca1b77938018e459d2b57a4a4b50fab18baa2c9c90171f`,name:`FlxChatbotInbox`,kind:`query`,plugin:`flx-chatbot`,document:`query FlxChatbotInbox {
  flxChatbotInbox {
    fluxChatUrl
    settingsUrl
    canDelete
    agentName
    maxUploadMb
  }
}`},Nr={id:`3d1066b0a921ce56b7c2d308c9adaf8c70ec80a47bc9a0058fe44ed455453977`,name:`FlxChatBotSet`,kind:`mutation`,plugin:`flx-chat`,document:`mutation FlxChatBotSet($input: FlxChatBotSetInput!) {
  flxChatBotSet(input: $input) {
    chat {
      ...FlxChatFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxChatFields on FlxChat {
  databaseId
  connectionId
  replyConnectionId
  replyConnectionPinned
  jid
  phoneDigits
  phoneFmt
  channel
  title
  name
  pushName
  avatarUrl
  labels
  notes
  status
  assignedTo
  unread
  pinned
  lastMs
  lastInMs
  group
  typing
  rev
  createdMs
  unknownName
  blocked
  optOut
  bot
  botBusy
  ai
  staffUser
  lastMessage {
    dir
    type
    body
    status
    user
  }
}`},Pr={id:`7209112092464e9287605c282c91c92645ef0849696e5172695e2922fe1ef302`,name:`FlxChatbotSettingsSave`,kind:`mutation`,plugin:`flx-chatbot`,document:`mutation FlxChatbotSettingsSave($input: FlxChatbotSettingsSaveInput!) {
  flxChatbotSettingsSave(input: $input) {
    settings {
      ...FlxChatbotSettingsFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxChatbotSettingsFields on FlxSettingsChatbot {
  enabled
  mode
  botName
  avatarId
  avatarIcon
  color
  colorText
  theme
  position
  offsetX
  offsetY
  launcherIcon
  launcherLabel
  launcherSize
  radius
  width
  headerStyle
  font
  mobileFull
  showBranding
  sound
  homeEnabled
  homeTitle
  homeText
  welcome
  placeholder
  quickReplies
  links
  whatsappNumber
  whatsappMessage
  whatsappLabel
  showTeam
  teaserEnabled
  teaserText
  teaserDelay
  aiPersona
  aiInstructions
  aiKnowledge
  aiSrcPages
  aiSrcPosts
  aiSrcProducts
  aiSrcWiki
  aiToolOrders
  aiToolLead
  aiCards
  aiMaxTurns
  aiHourLimit
  aiDailyLimit
  handoffTo
  hoursMode
  hours
  askEmail
  notifyEmail
  emailReplies
  rating
  uploads
  uploadMb
  dictation
  offlineText
  audience
  deviceDesktop
  deviceMobile
  excludeUrls
  retentionDays
  privacyText
  showOnHome
  showOnPosts
  showOnPages
  showOnShop
  showOnCart
  showOnCheckout
  showOnAccount
  showOnOther
}`},Fr={id:`11259c61f050df73ad268dfffe1900a04443e3e0af0a8dfed4bc9a33ad155db0`,name:`FlxChatbotSettingsScreen`,kind:`query`,plugin:`flx-chatbot`,document:`query FlxChatbotSettingsScreen($days: Int = 30) {
  flxSettings {
    chatbot {
      ...FlxChatbotSettingsFields
    }
  }
  flxChatbotAdmin {
    stats(days: $days) {
      total
      human
      resolved
      leads
      orders
      rating
      rated
      open
    }
    status {
      key
      state
      title
      text
      url
      urlLabel
    }
    textDefaults {
      key
      text
    }
    pageTypes {
      key
      label
    }
    weekdays {
      key
      label
    }
    avatarUrl
    notifyEmailDefault
    aiReady
    aiSettingsUrl
    fluxChatReady
    fluxChatActive
    shopActive
    ordersActive
    wikiActive
    inboxUrl
    siteUrl
    preview {
      config
      scriptUrl
    }
  }
}

fragment FlxChatbotSettingsFields on FlxSettingsChatbot {
  enabled
  mode
  botName
  avatarId
  avatarIcon
  color
  colorText
  theme
  position
  offsetX
  offsetY
  launcherIcon
  launcherLabel
  launcherSize
  radius
  width
  headerStyle
  font
  mobileFull
  showBranding
  sound
  homeEnabled
  homeTitle
  homeText
  welcome
  placeholder
  quickReplies
  links
  whatsappNumber
  whatsappMessage
  whatsappLabel
  showTeam
  teaserEnabled
  teaserText
  teaserDelay
  aiPersona
  aiInstructions
  aiKnowledge
  aiSrcPages
  aiSrcPosts
  aiSrcProducts
  aiSrcWiki
  aiToolOrders
  aiToolLead
  aiCards
  aiMaxTurns
  aiHourLimit
  aiDailyLimit
  handoffTo
  hoursMode
  hours
  askEmail
  notifyEmail
  emailReplies
  rating
  uploads
  uploadMb
  dictation
  offlineText
  audience
  deviceDesktop
  deviceMobile
  excludeUrls
  retentionDays
  privacyText
  showOnHome
  showOnPosts
  showOnPages
  showOnShop
  showOnCart
  showOnCheckout
  showOnAccount
  showOnOther
}`},Ir={id:`d2c81ff7d98d4dfca632940677e838977aff02b80322cda0dea02e91d397ee4c`,name:`FlxChatCheckNumber`,kind:`query`,plugin:`flx-chat`,document:`query FlxChatCheckNumber($phone: String!, $conn: String) {
  flxChatCheckNumber(phone: $phone, conn: $conn) {
    valid
    phone
    phoneFmt
    exists
    chatId
    name
  }
}`},Lr={id:`d43a6f56268e923592b6ce2f79e8b5731c46fcb36c72f0f9480ff6239bba7cf6`,name:`FlxChatConnectionArchive`,kind:`mutation`,plugin:`flx-chat`,document:`mutation FlxChatConnectionArchive($input: FlxChatConnectionArchiveInput!) {
  flxChatConnectionArchive(input: $input) {
    chats
    merged
    settings {
      ...FlxChatSettingsFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxChatSettingsFields on FlxChatSettings {
  brandName
  accent
  sendRead
  agentSignature
  restrictAgents
  showGroups
  unifyPhone
  deleteEveryoneHours
  pollInterval
  deleteData
  welcomeEnabled
  welcomeText
  awayEnabled
  awayText
  awayDays
  awayStart
  awayEnd
  awayThrottle
  agentsDonations
  agentsCertificates
  chipsBar
  msgDonationPending
  msgDonationDone
  msgReceipt
  bankText
  aiProvider
  aiModel
  aiModelBot
  aiModelVision
  aiModelAudio
  aiTemperature
  aiAutoSuggest
  aiInstructions
  botEnabled
  botScope
  botTestOnly
  botTestNumbers
  botPauseMinutes
  botPauseHours
  botDailyLimit
  botStaffDailyLimit
  botPresets
  botContextHours
  botTypes
  botReceiptAi
  botPriceFooter
  bankHolder
  bankIban
  bankDesc
  donateUrl
  payBankWithCard
  staffOwnIban
  staffIbanDonor
  staffCashTrust
  staffDisappearing
  staffNewNumbers
  staffInstRemind
  staffInstTime
  botAfterPayment
  botCancelText
  botLimitText
  botHandoffText
  botFallbackText
  botFallbackWait
  botTimeBudget
  botMaxSteps
  botReactionConfirm
  botNotifyNumbers
  botHandoffWords
  botLangCurrency
  botInstructions
  botOptoutText
  memEnabled
  memAfterHours
  workersMax
  workersReserved
  presenceOn
  syncGapOn
  memWindowFrom
  memWindowTo
  botReactions
  botVoice
  botVoiceMax
  botWidgets
  benefCertNotify
  benefCertText
  remEnabled
  remTime
  remMax
  staffOn
  donorMsgsTo
  donorMsgsPhone
  refMsgs
  refNotify
  staffDonorText
  refCertNotify
  refCertText
  staffCertMax
  staffQueryOn
  staffQueryPreview
  staffQueryMax
  emailVerify
  verifyTtl
  verifyMaxFails
  verifyPhoneChannel
  verifyFailText
  verifyMsg
  botSiteSearch
  botSiteTypes
  botSiteExclude
  mirrorGroup
  mirrorEnabled
  notifyToGroup
  connections {
    id
    label
    source
    sources {
      value
      label
    }
    typeLabel
    baseUrl
    instance
    hasApiKey
    selfChat
    state
    virtual
    usable
    chats
    lastWebhookAt {
      relative
    }
  }
  archived {
    id
    label
    into
    archivedAt {
      label
    }
  }
  labels {
    id
    name
    color
  }
  botThink {
    role
    label
    level
  }
  botPersonRules
  botGroups {
    id
    level
    trigger
  }
  context {
    mailOn
    connectionsUrl
    certificatesOn
    donateOn
    rolesOn
    aiOn
    aiReady
    aiProblem
    aiProviders {
      value
      label
    }
    aiUsageMonth
    aiUsageCalls
    aiUsageTokens
    aiUsageCost
    imagesOn
    imagesPlugin
    siteName
    timezone
    openNow
    agents
    newSource
    newSources {
      value
      label
    }
    donationTypes {
      value
      label
    }
    postTypes {
      name
      label
      auto
    }
    thinkingLevels {
      value
      label
    }
    mirrorError
    pricePreview
    defaults {
      msgDonationPending
      msgDonationDone
      msgReceipt
      bankText
      bankHolder
      bankIban
      donateUrl
      cancelText
      handoffWords
      benefCertText
      refCertText
      verifyFailText
      verifyMsg
    }
  }
}`},Rr={id:`38b027f4afa4f9d7c260407b53337eda1ae4ecc54b7face5a680cef36a5dc388`,name:`FlxChatConnectionImport`,kind:`mutation`,plugin:`flx-chat`,document:`mutation FlxChatConnectionImport($input: FlxChatConnectionImportInput!) {
  flxChatConnectionImport(input: $input) {
    ok
    chats
    messages
    error
    errors {
      code
      message
      field
    }
  }
}`},zr={id:`d9edf3602078e1daef48ccd50a848d0bbf0465cb72248808e194fbc92249e564`,name:`FlxChatConnectionQr`,kind:`mutation`,plugin:`flx-chat`,document:`mutation FlxChatConnectionQr($input: FlxChatConnectionQrInput!) {
  flxChatConnectionQr(input: $input) {
    ok
    qr
    code
    state
    error
    errors {
      code
      message
      field
    }
  }
}`},Br={id:`d12ca84d7c9f0db15c4f4b9a2871b597014bf445eea3c2758f688638081e5b8c`,name:`FlxChatConnectionStatus`,kind:`mutation`,plugin:`flx-chat`,document:`mutation FlxChatConnectionStatus($input: FlxChatConnectionStatusInput!) {
  flxChatConnectionStatus(input: $input) {
    state
    errors {
      code
      message
      field
    }
  }
}`},Vr={id:`6137a9200988de0b5149b5194e8c17d1ae99d28682d5638708a9f55e8e416e91`,name:`FlxChatConnectionTest`,kind:`mutation`,plugin:`flx-chat`,document:`mutation FlxChatConnectionTest($input: FlxChatConnectionTestInput!) {
  flxChatConnectionTest(input: $input) {
    result {
      ok
      state
      error
      stored
      webhookOk
      webhookUrl
      version
      provider
      label
      bridge
      hookKnown
      hookAgo
      hookError
      hookPending
    }
    errors {
      code
      message
      field
    }
  }
}`},Hr={id:`3b2d441a7e44c270fa890884b7f9c5ee786b5d050b624a6f7fec0a605396dbab`,name:`FlxChatConnectionUnarchive`,kind:`mutation`,plugin:`flx-chat`,document:`mutation FlxChatConnectionUnarchive($input: FlxChatConnectionUnarchiveInput!) {
  flxChatConnectionUnarchive(input: $input) {
    settings {
      ...FlxChatSettingsFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxChatSettingsFields on FlxChatSettings {
  brandName
  accent
  sendRead
  agentSignature
  restrictAgents
  showGroups
  unifyPhone
  deleteEveryoneHours
  pollInterval
  deleteData
  welcomeEnabled
  welcomeText
  awayEnabled
  awayText
  awayDays
  awayStart
  awayEnd
  awayThrottle
  agentsDonations
  agentsCertificates
  chipsBar
  msgDonationPending
  msgDonationDone
  msgReceipt
  bankText
  aiProvider
  aiModel
  aiModelBot
  aiModelVision
  aiModelAudio
  aiTemperature
  aiAutoSuggest
  aiInstructions
  botEnabled
  botScope
  botTestOnly
  botTestNumbers
  botPauseMinutes
  botPauseHours
  botDailyLimit
  botStaffDailyLimit
  botPresets
  botContextHours
  botTypes
  botReceiptAi
  botPriceFooter
  bankHolder
  bankIban
  bankDesc
  donateUrl
  payBankWithCard
  staffOwnIban
  staffIbanDonor
  staffCashTrust
  staffDisappearing
  staffNewNumbers
  staffInstRemind
  staffInstTime
  botAfterPayment
  botCancelText
  botLimitText
  botHandoffText
  botFallbackText
  botFallbackWait
  botTimeBudget
  botMaxSteps
  botReactionConfirm
  botNotifyNumbers
  botHandoffWords
  botLangCurrency
  botInstructions
  botOptoutText
  memEnabled
  memAfterHours
  workersMax
  workersReserved
  presenceOn
  syncGapOn
  memWindowFrom
  memWindowTo
  botReactions
  botVoice
  botVoiceMax
  botWidgets
  benefCertNotify
  benefCertText
  remEnabled
  remTime
  remMax
  staffOn
  donorMsgsTo
  donorMsgsPhone
  refMsgs
  refNotify
  staffDonorText
  refCertNotify
  refCertText
  staffCertMax
  staffQueryOn
  staffQueryPreview
  staffQueryMax
  emailVerify
  verifyTtl
  verifyMaxFails
  verifyPhoneChannel
  verifyFailText
  verifyMsg
  botSiteSearch
  botSiteTypes
  botSiteExclude
  mirrorGroup
  mirrorEnabled
  notifyToGroup
  connections {
    id
    label
    source
    sources {
      value
      label
    }
    typeLabel
    baseUrl
    instance
    hasApiKey
    selfChat
    state
    virtual
    usable
    chats
    lastWebhookAt {
      relative
    }
  }
  archived {
    id
    label
    into
    archivedAt {
      label
    }
  }
  labels {
    id
    name
    color
  }
  botThink {
    role
    label
    level
  }
  botPersonRules
  botGroups {
    id
    level
    trigger
  }
  context {
    mailOn
    connectionsUrl
    certificatesOn
    donateOn
    rolesOn
    aiOn
    aiReady
    aiProblem
    aiProviders {
      value
      label
    }
    aiUsageMonth
    aiUsageCalls
    aiUsageTokens
    aiUsageCost
    imagesOn
    imagesPlugin
    siteName
    timezone
    openNow
    agents
    newSource
    newSources {
      value
      label
    }
    donationTypes {
      value
      label
    }
    postTypes {
      name
      label
      auto
    }
    thinkingLevels {
      value
      label
    }
    mirrorError
    pricePreview
    defaults {
      msgDonationPending
      msgDonationDone
      msgReceipt
      bankText
      bankHolder
      bankIban
      donateUrl
      cancelText
      handoffWords
      benefCertText
      refCertText
      verifyFailText
      verifyMsg
    }
  }
}`},Ur={id:`5a4c9286053ed8eb7e2eecba9cd462d9da2603a50ac9c25ec9f6f5557f13876d`,name:`FlxChatConnectionWebhook`,kind:`mutation`,plugin:`flx-chat`,document:`mutation FlxChatConnectionWebhook($input: FlxChatConnectionWebhookInput!) {
  flxChatConnectionWebhook(input: $input) {
    ok
    error
    errors {
      code
      message
      field
    }
  }
}`},Wr={id:`330058496ee65a7d8c8d33d17782a1eb263c3e2c6761ad53b6b2da7266c4e844`,name:`FlxChatContactMemory`,kind:`query`,plugin:`flx-chat`,document:`query FlxChatContactMemory($chatId: Int!) {
  flxChatContactMemory(chatId: $chatId) {
    items {
      databaseId
      key
      value
      summary
      created {
        iso
        timestamp
        label
        relative
      }
      updated {
        iso
        timestamp
        label
        relative
      }
    }
    tokens
  }
}`},Gr={id:`60c8fffa9d9b0358bb5a1bb2740fb6d9a5bc8e5b4f70bc4e6dfab41425df081c`,name:`FlxChatCreate`,kind:`mutation`,plugin:`flx-chat`,document:`mutation FlxChatCreate($input: FlxChatCreateInput!) {
  flxChatCreate(input: $input) {
    chat {
      ...FlxChatFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxChatFields on FlxChat {
  databaseId
  connectionId
  replyConnectionId
  replyConnectionPinned
  jid
  phoneDigits
  phoneFmt
  channel
  title
  name
  pushName
  avatarUrl
  labels
  notes
  status
  assignedTo
  unread
  pinned
  lastMs
  lastInMs
  group
  typing
  rev
  createdMs
  unknownName
  blocked
  optOut
  bot
  botBusy
  ai
  staffUser
  lastMessage {
    dir
    type
    body
    status
    user
  }
}`},Kr={id:`1af79edbea0b5f80ce3508242f68eadb36dc56c11cafff79a10b4316406b55ec`,name:`FlxChatEditorSession`,kind:`query`,plugin:`flx-chat`,document:`query FlxChatEditorSession($id: Int!) {
  flxChatEditorSession(id: $id) {
    ...FlxChatEditorSessionFields
  }
}

fragment FlxChatEditorSessionFields on FlxChatEditorSession {
  databaseId
  title
  archived
  log {
    kind
    text
  }
  base
  draft
  pending
  usage {
    ...FlxChatMonthFields
  }
  testHistory {
    role
    content
  }
  background {
    ...FlxChatTestBackgroundFields
  }
}

fragment FlxChatMonthFields on FlxChatAiUsage {
  tokensIn
  tokensOut
  calls
  cost
}

fragment FlxChatTestBackgroundFields on FlxChatTestBackground {
  code {
    code
    to
    channel
    until
  }
  donations {
    index
    databaseId
    title
    amount
    method
    status
    date
    sample
  }
  memory {
    value
    label
  }
  reminders {
    title
    task
    when
    next
  }
  reminderDraft
  phones
  emails
  locked
}`},qr={id:`58dc52747dcd745f3d0ab6590c5c7cb1a2bc2e6e4117613bfc8ce6eddb604e53`,name:`FlxChatEditorSessionDelete`,kind:`mutation`,plugin:`flx-chat`,document:`mutation FlxChatEditorSessionDelete($input: FlxChatEditorSessionDeleteInput!) {
  flxChatEditorSessionDelete(input: $input) {
    deletedId
    errors {
      code
      message
      field
    }
  }
}`},Jr={id:`868085ba8fe6d11f7d38c8dd5d253e5cff6b75e8457203cc9d3239853980a0c0`,name:`FlxChatEditorSessions`,kind:`query`,plugin:`flx-chat`,document:`query FlxChatEditorSessions($filter: FlxChatEditorFilter, $search: String) {
  flxChatEditorSessions(filter: $filter, search: $search) {
    databaseId
    title
    archived
    updated
    hasDraft
  }
}`},Yr={id:`d1141b98572971c41ada8184c60c8b7bb2ea2ddc50fd2db9be5760c92a08efd1`,name:`FlxChatEditorSessionUpdate`,kind:`mutation`,plugin:`flx-chat`,document:`mutation FlxChatEditorSessionUpdate($input: FlxChatEditorSessionUpdateInput!) {
  flxChatEditorSessionUpdate(input: $input) {
    session {
      ...FlxChatEditorSessionFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxChatEditorSessionFields on FlxChatEditorSession {
  databaseId
  title
  archived
  log {
    kind
    text
  }
  base
  draft
  pending
  usage {
    ...FlxChatMonthFields
  }
  testHistory {
    role
    content
  }
  background {
    ...FlxChatTestBackgroundFields
  }
}

fragment FlxChatMonthFields on FlxChatAiUsage {
  tokensIn
  tokensOut
  calls
  cost
}

fragment FlxChatTestBackgroundFields on FlxChatTestBackground {
  code {
    code
    to
    channel
    until
  }
  donations {
    index
    databaseId
    title
    amount
    method
    status
    date
    sample
  }
  memory {
    value
    label
  }
  reminders {
    title
    task
    when
    next
  }
  reminderDraft
  phones
  emails
  locked
}`},Xr={id:`502dbacaf3af6f39e88318b4e290c03fd1996a5bc1c0420359feea07a55d35e1`,name:`FlxChatEditorStep`,kind:`mutation`,plugin:`flx-chat`,document:`mutation FlxChatEditorStep($input: FlxChatEditorStepInput!) {
  flxChatEditorStep(input: $input) {
    session {
      ...FlxChatEditorSessionFields
    }
    done
    month {
      ...FlxChatMonthFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxChatEditorSessionFields on FlxChatEditorSession {
  databaseId
  title
  archived
  log {
    kind
    text
  }
  base
  draft
  pending
  usage {
    ...FlxChatMonthFields
  }
  testHistory {
    role
    content
  }
  background {
    ...FlxChatTestBackgroundFields
  }
}

fragment FlxChatMonthFields on FlxChatAiUsage {
  tokensIn
  tokensOut
  calls
  cost
}

fragment FlxChatTestBackgroundFields on FlxChatTestBackground {
  code {
    code
    to
    channel
    until
  }
  donations {
    index
    databaseId
    title
    amount
    method
    status
    date
    sample
  }
  memory {
    value
    label
  }
  reminders {
    title
    task
    when
    next
  }
  reminderDraft
  phones
  emails
  locked
}`},Zr={id:`92559a621ec5f3b7493196b4a921706106b27b64c54fc00144a3a2af39e7600d`,name:`FlxChatGroups`,kind:`query`,plugin:`flx-chat`,document:`query FlxChatGroups($refresh: Boolean) {
  flxChatGroups(refresh: $refresh) {
    id
    name
  }
}`},Qr={id:`bf0ea66d59e622211b2b244859af8d13434430d77e3195743ef484dd90bb253b`,name:`FlxChatInbox`,kind:`query`,plugin:`flx-chat`,document:`query FlxChatInbox {
  flxChatInbox {
    me {
      databaseId
      name
      manage
    }
    delHours
    agents {
      databaseId
      name
    }
    labels {
      id
      name
      color
    }
    connections {
      id
      label
      color
      state
    }
    replies {
      databaseId
      shortcut
      title
      body
      category
      uses
    }
    staff {
      databaseId
      name
    }
    chips
    unread
    ai
    bot
    rev
    classicUrl
    pulse
  }
}`},$r={id:`04590e29691166e72ef8a542ba273f687314fe48085cf4eaa2a53e8147857357`,name:`FlxChatJobs`,kind:`query`,plugin:`flx-chat`,document:`query FlxChatJobs {
  flxChatJobs {
    ...FlxChatJobsFields
  }
}

fragment FlxChatJobsFields on FlxChatJobs {
  enabled
  max
  reserved
  hours
  window
  working
  replying
  summarizing
  queued
  waiting
  doneToday
  costToday
  pausedReason
  nodes {
    databaseId
    kind
    status
    title
    url
    attempts
    created {
      iso
      timestamp
      label
      relative
    }
    started {
      iso
      timestamp
      label
      relative
    }
    finished {
      iso
      timestamp
      label
      relative
    }
    ms
    cost
    tokens
    note
    manual
    hasTrace
  }
}`},ei={id:`8ed528d9c4da43a9d56435c942c5197e85341831b4959faedaf70b38b997978a`,name:`FlxChatJobsScan`,kind:`mutation`,plugin:`flx-chat`,document:`mutation FlxChatJobsScan($input: FlxChatJobsScanInput!) {
  flxChatJobsScan(input: $input) {
    queued
    jobs {
      ...FlxChatJobsFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxChatJobsFields on FlxChatJobs {
  enabled
  max
  reserved
  hours
  window
  working
  replying
  summarizing
  queued
  waiting
  doneToday
  costToday
  pausedReason
  nodes {
    databaseId
    kind
    status
    title
    url
    attempts
    created {
      iso
      timestamp
      label
      relative
    }
    started {
      iso
      timestamp
      label
      relative
    }
    finished {
      iso
      timestamp
      label
      relative
    }
    ms
    cost
    tokens
    note
    manual
    hasTrace
  }
}`},ti={id:`23c6bf445f00bfa44cae4a7ad3b1af4a1bc7cd75bc2efd2751b57cf603d6e83a`,name:`FlxChatJobTrace`,kind:`query`,plugin:`flx-chat`,document:`query FlxChatJobTrace($id: Int!) {
  flxChatJobTrace(id: $id) {
    text
    thinkLevel
    loop
    continued
    error
    steps {
      model
      ms
      tokensIn
      tokensOut
      cost
      thinking
      text
      tools {
        name
        args
        result
        ms
      }
    }
  }
}`},ni={id:`db34aa00716f7d4845997146ca6f0a6bc420b3f9fbe51c80d2b95004606590cd`,name:`FlxChatLinkPreview`,kind:`query`,plugin:`flx-chat`,document:`query FlxChatLinkPreview($url: String!) {
  flxChatLinkPreview(url: $url) {
    url
    title
    desc
    image
    site
    domain
  }
}`},ri={id:`4d3b37667421ecbebfa6839c44ad53312e6c74e63f0637e1215a68f94830b816`,name:`FlxChatList`,kind:`query`,plugin:`flx-chat`,document:`query FlxChatList($filter: FlxChatFilter, $search: String, $label: String, $channel: String, $connection: String, $first: Int = 50, $after: String) {
  flxChats(
    filter: $filter
    search: $search
    label: $label
    channel: $channel
    connection: $connection
    first: $first
    after: $after
  ) {
    nodes {
      ...FlxChatFields
    }
    pageInfo {
      hasNextPage
      endCursor
    }
    totalCount
  }
}

fragment FlxChatFields on FlxChat {
  databaseId
  connectionId
  replyConnectionId
  replyConnectionPinned
  jid
  phoneDigits
  phoneFmt
  channel
  title
  name
  pushName
  avatarUrl
  labels
  notes
  status
  assignedTo
  unread
  pinned
  lastMs
  lastInMs
  group
  typing
  rev
  createdMs
  unknownName
  blocked
  optOut
  bot
  botBusy
  ai
  staffUser
  lastMessage {
    dir
    type
    body
    status
    user
  }
}`},ii={id:`fdcda525c1e35f9d5a458d6f10a9277c761b8d4ffc61ea88a8251ca6bd674a95`,name:`FlxChatMarkRead`,kind:`mutation`,plugin:`flx-chat`,document:`mutation FlxChatMarkRead($input: FlxChatMarkReadInput!) {
  flxChatMarkRead(input: $input) {
    chat {
      databaseId
      unread
    }
    errors {
      code
      message
      field
    }
  }
}`},ai={id:`022e1ac8a2cb0f1a80de0168696d7c82f9b8b6a755c1b8ad7ba152831ab0e19f`,name:`FlxChatMemoryStats`,kind:`query`,plugin:`flx-chat`,document:`query FlxChatMemoryStats {
  flxChatMemoryStats {
    people
    facts
    summaries
    tokens
    top {
      ...FlxChatMemoryPersonFields
    }
  }
}

fragment FlxChatMemoryPersonFields on FlxChatMemoryPerson {
  chatId
  title
  phone
  facts
  summaries
  tokens
  updated {
    iso
    timestamp
    label
    relative
  }
  url
}`},oi={id:`ba5489ac300b0fe681d4d052d4b6a789a5f44933a9e5b1639cfb8147ede448a6`,name:`FlxChatMessageDelete`,kind:`mutation`,plugin:`flx-chat`,document:`mutation FlxChatMessageDelete($input: FlxChatMessageDeleteInput!) {
  flxChatMessageDelete(input: $input) {
    message {
      ...FlxChatMessageFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxChatMessageFields on FlxChatMessage {
  databaseId
  chatId
  wa
  dir
  type
  body
  status
  error
  author
  authorId
  source
  sender
  ts
  rev
  edited
  deleted
  deletion {
    scope
    by
    at {
      label
      relative
    }
    empty
  }
  revokeUntil {
    timestamp
  }
  linkPreviewSkipped
  rcheck {
    verdict
    summary
  }
  media {
    ptt
    ready
    secs
    file {
      url
      name
      mime
      size
    }
  }
  quoted {
    databaseId
    dir
    type
    body
    author
  }
  reactions {
    side
    emoji
  }
  vcardPhone
  vcards {
    name
    phone
  }
}`},si={id:`3fee31f1b4c997c89d542357dfa8880d2d17ed978a87ac62ee4da5182ce07ffe`,name:`FlxChatMessageReact`,kind:`mutation`,plugin:`flx-chat`,document:`mutation FlxChatMessageReact($input: FlxChatMessageReactInput!) {
  flxChatMessageReact(input: $input) {
    message {
      ...FlxChatMessageFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxChatMessageFields on FlxChatMessage {
  databaseId
  chatId
  wa
  dir
  type
  body
  status
  error
  author
  authorId
  source
  sender
  ts
  rev
  edited
  deleted
  deletion {
    scope
    by
    at {
      label
      relative
    }
    empty
  }
  revokeUntil {
    timestamp
  }
  linkPreviewSkipped
  rcheck {
    verdict
    summary
  }
  media {
    ptt
    ready
    secs
    file {
      url
      name
      mime
      size
    }
  }
  quoted {
    databaseId
    dir
    type
    body
    author
  }
  reactions {
    side
    emoji
  }
  vcardPhone
  vcards {
    name
    phone
  }
}`},ci={id:`7918325eb460dbce22b7cad659e05064142de24ac4100ed29c71f7dba5b776a9`,name:`FlxChatMessageRetry`,kind:`mutation`,plugin:`flx-chat`,document:`mutation FlxChatMessageRetry($input: FlxChatMessageRetryInput!) {
  flxChatMessageRetry(input: $input) {
    message {
      ...FlxChatMessageFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxChatMessageFields on FlxChatMessage {
  databaseId
  chatId
  wa
  dir
  type
  body
  status
  error
  author
  authorId
  source
  sender
  ts
  rev
  edited
  deleted
  deletion {
    scope
    by
    at {
      label
      relative
    }
    empty
  }
  revokeUntil {
    timestamp
  }
  linkPreviewSkipped
  rcheck {
    verdict
    summary
  }
  media {
    ptt
    ready
    secs
    file {
      url
      name
      mime
      size
    }
  }
  quoted {
    databaseId
    dir
    type
    body
    author
  }
  reactions {
    side
    emoji
  }
  vcardPhone
  vcards {
    name
    phone
  }
}`},li={id:`41a45f8cf7edf386e17134774b97ed9a65f75045a094c7c7a7547e0723baf0bb`,name:`FlxChatMessages`,kind:`query`,plugin:`flx-chat`,document:`query FlxChatMessages($chatId: ID!, $before: Int, $first: Int = 40) {
  flxChatMessages(chatId: $chatId, before: $before, first: $first) {
    messages {
      ...FlxChatMessageFields
    }
    hasMore
    note
  }
}

fragment FlxChatMessageFields on FlxChatMessage {
  databaseId
  chatId
  wa
  dir
  type
  body
  status
  error
  author
  authorId
  source
  sender
  ts
  rev
  edited
  deleted
  deletion {
    scope
    by
    at {
      label
      relative
    }
    empty
  }
  revokeUntil {
    timestamp
  }
  linkPreviewSkipped
  rcheck {
    verdict
    summary
  }
  media {
    ptt
    ready
    secs
    file {
      url
      name
      mime
      size
    }
  }
  quoted {
    databaseId
    dir
    type
    body
    author
  }
  reactions {
    side
    emoji
  }
  vcardPhone
  vcards {
    name
    phone
  }
}`},ui={id:`89f3e76f53f0a295caef70f656249ddbc1173e6a313cf4b7ea04cbad8f943017`,name:`FlxChatMessageSend`,kind:`mutation`,plugin:`flx-chat`,document:`mutation FlxChatMessageSend($input: FlxChatMessageSendInput!) {
  flxChatMessageSend(input: $input) {
    message {
      ...FlxChatMessageFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxChatMessageFields on FlxChatMessage {
  databaseId
  chatId
  wa
  dir
  type
  body
  status
  error
  author
  authorId
  source
  sender
  ts
  rev
  edited
  deleted
  deletion {
    scope
    by
    at {
      label
      relative
    }
    empty
  }
  revokeUntil {
    timestamp
  }
  linkPreviewSkipped
  rcheck {
    verdict
    summary
  }
  media {
    ptt
    ready
    secs
    file {
      url
      name
      mime
      size
    }
  }
  quoted {
    databaseId
    dir
    type
    body
    author
  }
  reactions {
    side
    emoji
  }
  vcardPhone
  vcards {
    name
    phone
  }
}`},di={id:`60ace37ffbee6d290221f2ae64d5a8af538815ab1afbd538ad117856511e9d1f`,name:`FlxChatOpen`,kind:`query`,plugin:`flx-chat`,document:`query FlxChatOpen($id: ID!) {
  flxChat(id: $id) {
    ...FlxChatFields
    sections {
      id
      title
      items {
        label
        sub
        url
      }
    }
  }
}

fragment FlxChatFields on FlxChat {
  databaseId
  connectionId
  replyConnectionId
  replyConnectionPinned
  jid
  phoneDigits
  phoneFmt
  channel
  title
  name
  pushName
  avatarUrl
  labels
  notes
  status
  assignedTo
  unread
  pinned
  lastMs
  lastInMs
  group
  typing
  rev
  createdMs
  unknownName
  blocked
  optOut
  bot
  botBusy
  ai
  staffUser
  lastMessage {
    dir
    type
    body
    status
    user
  }
}`},fi={id:`5b1439b8d06d48bf560dbe724ce52f44901b7ef35a6bae62d664dcc873ed034c`,name:`FlxChatPromptActivate`,kind:`mutation`,plugin:`flx-chat`,document:`mutation FlxChatPromptActivate($input: FlxChatPromptActivateInput!) {
  flxChatPromptActivate(input: $input) {
    prompt {
      ...FlxChatPromptFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxChatPromptFields on FlxChatPrompt {
  active
  text
  versions {
    id
    note
    by
    at {
      iso
      timestamp
      label
      relative
    }
  }
}`},pi={id:`33590b9d0ef70432fe216660babd5add5b19c28785b839a70f85ae85c75a1c23`,name:`FlxChatPromptPreview`,kind:`mutation`,plugin:`flx-chat`,document:`mutation FlxChatPromptPreview($input: FlxChatPromptPreviewInput!) {
  flxChatPromptPreview(input: $input) {
    text
    errors {
      code
      message
      field
    }
  }
}`},mi={id:`5a90bf88b42c34b242dccc542879cff823fb8fd8741fef0a55d801dfcd160c42`,name:`FlxChatPromptSave`,kind:`mutation`,plugin:`flx-chat`,document:`mutation FlxChatPromptSave($input: FlxChatPromptSaveInput!) {
  flxChatPromptSave(input: $input) {
    prompt {
      ...FlxChatPromptFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxChatPromptFields on FlxChatPrompt {
  active
  text
  versions {
    id
    note
    by
    at {
      iso
      timestamp
      label
      relative
    }
  }
}`},hi={id:`d7755300c754a3ad4792dcee23df2e2b90876734026e13c16c1c884f3b64a13e`,name:`FlxChatPromptTemplates`,kind:`query`,plugin:`flx-chat`,document:`query FlxChatPromptTemplates {
  flxChatPromptTemplates {
    key
    label
    text
  }
}`},gi={id:`226a33071d5ea3aaf9fb17210c951fa546eb243c97f9372f9ae974e20f7be672`,name:`FlxChatPromptText`,kind:`query`,plugin:`flx-chat`,document:`query FlxChatPromptText($id: String!) {
  flxChatPromptText(id: $id)
}`},_i={id:`f0f2593ffba14f99e614eacae458a85b950c030d09927e9ca759c7d6c83c5b11`,name:`FlxChatReplyUse`,kind:`mutation`,plugin:`flx-chat`,document:`mutation FlxChatReplyUse($input: FlxChatReplyUseInput!) {
  flxChatReplyUse(input: $input) {
    text
    errors {
      code
      message
      field
    }
  }
}`},vi={id:`364167645836db546bb3aae2570d8f90f21f8e06d3c11fb14bd0f369e8be0900`,name:`FlxChatReportAdd`,kind:`mutation`,plugin:`flx-chat`,document:`mutation FlxChatReportAdd($input: FlxChatReportAddInput!) {
  flxChatReportAdd(input: $input) {
    id
    reports {
      ...FlxChatReportsFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxChatReportsFields on FlxChatReports {
  on
  days {
    value
    label
  }
  people {
    databaseId
    name
    hasNumber
  }
  rules {
    id
    title
    active
    audience
    users
    content
    period
    freq
    weekday
    monthday
    time
    motivation
    recipientCount
    lastSent {
      iso
      timestamp
      label
      relative
    }
  }
}`},yi={id:`47650158f442b5e7f1cefa63435eb8ac7ed5c6b87ca4a911357406b9d098fc2f`,name:`FlxChatReportDelete`,kind:`mutation`,plugin:`flx-chat`,document:`mutation FlxChatReportDelete($input: FlxChatReportDeleteInput!) {
  flxChatReportDelete(input: $input) {
    reports {
      ...FlxChatReportsFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxChatReportsFields on FlxChatReports {
  on
  days {
    value
    label
  }
  people {
    databaseId
    name
    hasNumber
  }
  rules {
    id
    title
    active
    audience
    users
    content
    period
    freq
    weekday
    monthday
    time
    motivation
    recipientCount
    lastSent {
      iso
      timestamp
      label
      relative
    }
  }
}`},bi={id:`95746c6a69f76d4089d034b37e4ca36838d243f74e970fa1a76013d439b3472a`,name:`FlxChatReportPreview`,kind:`query`,plugin:`flx-chat`,document:`query FlxChatReportPreview($rule: FlxChatReportInput!) {
  flxChatReportPreview(rule: $rule)
}`},xi={id:`aedd8f76745e149ae74b7d25ce714c53a2724d58fd9bf0b41fd06643bdcfa71b`,name:`FlxChatReports`,kind:`query`,plugin:`flx-chat`,document:`query FlxChatReports {
  flxChatReports {
    ...FlxChatReportsFields
  }
}

fragment FlxChatReportsFields on FlxChatReports {
  on
  days {
    value
    label
  }
  people {
    databaseId
    name
    hasNumber
  }
  rules {
    id
    title
    active
    audience
    users
    content
    period
    freq
    weekday
    monthday
    time
    motivation
    recipientCount
    lastSent {
      iso
      timestamp
      label
      relative
    }
  }
}`},Si={id:`40988ab3331ffbb80531209b04cbf4cfd0bf55e69a507f70238e9a45cb79727b`,name:`FlxChatReportSend`,kind:`mutation`,plugin:`flx-chat`,document:`mutation FlxChatReportSend($input: FlxChatReportSendInput!) {
  flxChatReportSend(input: $input) {
    sent
    done
    total
    next
    errors {
      code
      message
      field
    }
  }
}`},Ci={id:`d88b0c18832fb42c4c658e4652c37ade4621df6a617c283dae8617669a4537c5`,name:`FlxChatReportsSave`,kind:`mutation`,plugin:`flx-chat`,document:`mutation FlxChatReportsSave($input: FlxChatReportsSaveInput!) {
  flxChatReportsSave(input: $input) {
    reports {
      ...FlxChatReportsFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxChatReportsFields on FlxChatReports {
  on
  days {
    value
    label
  }
  people {
    databaseId
    name
    hasNumber
  }
  rules {
    id
    title
    active
    audience
    users
    content
    period
    freq
    weekday
    monthday
    time
    motivation
    recipientCount
    lastSent {
      iso
      timestamp
      label
      relative
    }
  }
}`},wi={id:`8c65a839a1c6898ded82c54981051d12e2a6cf6082d28fdaf24f8e54cc0c1897`,name:`FlxChatSettings`,kind:`query`,plugin:`flx-chat`,document:`query FlxChatSettings {
  flxChatSettings {
    ...FlxChatSettingsFields
  }
}

fragment FlxChatSettingsFields on FlxChatSettings {
  brandName
  accent
  sendRead
  agentSignature
  restrictAgents
  showGroups
  unifyPhone
  deleteEveryoneHours
  pollInterval
  deleteData
  welcomeEnabled
  welcomeText
  awayEnabled
  awayText
  awayDays
  awayStart
  awayEnd
  awayThrottle
  agentsDonations
  agentsCertificates
  chipsBar
  msgDonationPending
  msgDonationDone
  msgReceipt
  bankText
  aiProvider
  aiModel
  aiModelBot
  aiModelVision
  aiModelAudio
  aiTemperature
  aiAutoSuggest
  aiInstructions
  botEnabled
  botScope
  botTestOnly
  botTestNumbers
  botPauseMinutes
  botPauseHours
  botDailyLimit
  botStaffDailyLimit
  botPresets
  botContextHours
  botTypes
  botReceiptAi
  botPriceFooter
  bankHolder
  bankIban
  bankDesc
  donateUrl
  payBankWithCard
  staffOwnIban
  staffIbanDonor
  staffCashTrust
  staffDisappearing
  staffNewNumbers
  staffInstRemind
  staffInstTime
  botAfterPayment
  botCancelText
  botLimitText
  botHandoffText
  botFallbackText
  botFallbackWait
  botTimeBudget
  botMaxSteps
  botReactionConfirm
  botNotifyNumbers
  botHandoffWords
  botLangCurrency
  botInstructions
  botOptoutText
  memEnabled
  memAfterHours
  workersMax
  workersReserved
  presenceOn
  syncGapOn
  memWindowFrom
  memWindowTo
  botReactions
  botVoice
  botVoiceMax
  botWidgets
  benefCertNotify
  benefCertText
  remEnabled
  remTime
  remMax
  staffOn
  donorMsgsTo
  donorMsgsPhone
  refMsgs
  refNotify
  staffDonorText
  refCertNotify
  refCertText
  staffCertMax
  staffQueryOn
  staffQueryPreview
  staffQueryMax
  emailVerify
  verifyTtl
  verifyMaxFails
  verifyPhoneChannel
  verifyFailText
  verifyMsg
  botSiteSearch
  botSiteTypes
  botSiteExclude
  mirrorGroup
  mirrorEnabled
  notifyToGroup
  connections {
    id
    label
    source
    sources {
      value
      label
    }
    typeLabel
    baseUrl
    instance
    hasApiKey
    selfChat
    state
    virtual
    usable
    chats
    lastWebhookAt {
      relative
    }
  }
  archived {
    id
    label
    into
    archivedAt {
      label
    }
  }
  labels {
    id
    name
    color
  }
  botThink {
    role
    label
    level
  }
  botPersonRules
  botGroups {
    id
    level
    trigger
  }
  context {
    mailOn
    connectionsUrl
    certificatesOn
    donateOn
    rolesOn
    aiOn
    aiReady
    aiProblem
    aiProviders {
      value
      label
    }
    aiUsageMonth
    aiUsageCalls
    aiUsageTokens
    aiUsageCost
    imagesOn
    imagesPlugin
    siteName
    timezone
    openNow
    agents
    newSource
    newSources {
      value
      label
    }
    donationTypes {
      value
      label
    }
    postTypes {
      name
      label
      auto
    }
    thinkingLevels {
      value
      label
    }
    mirrorError
    pricePreview
    defaults {
      msgDonationPending
      msgDonationDone
      msgReceipt
      bankText
      bankHolder
      bankIban
      donateUrl
      cancelText
      handoffWords
      benefCertText
      refCertText
      verifyFailText
      verifyMsg
    }
  }
}`},Ti={id:`f4e298be363ec9416b5a6f9caccaf93289efe2f142494d261921bd9ff2b46568`,name:`FlxChatSettingsSave`,kind:`mutation`,plugin:`flx-chat`,document:`mutation FlxChatSettingsSave($input: FlxChatSettingsSaveInput!) {
  flxChatSettingsSave(input: $input) {
    settings {
      ...FlxChatSettingsFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxChatSettingsFields on FlxChatSettings {
  brandName
  accent
  sendRead
  agentSignature
  restrictAgents
  showGroups
  unifyPhone
  deleteEveryoneHours
  pollInterval
  deleteData
  welcomeEnabled
  welcomeText
  awayEnabled
  awayText
  awayDays
  awayStart
  awayEnd
  awayThrottle
  agentsDonations
  agentsCertificates
  chipsBar
  msgDonationPending
  msgDonationDone
  msgReceipt
  bankText
  aiProvider
  aiModel
  aiModelBot
  aiModelVision
  aiModelAudio
  aiTemperature
  aiAutoSuggest
  aiInstructions
  botEnabled
  botScope
  botTestOnly
  botTestNumbers
  botPauseMinutes
  botPauseHours
  botDailyLimit
  botStaffDailyLimit
  botPresets
  botContextHours
  botTypes
  botReceiptAi
  botPriceFooter
  bankHolder
  bankIban
  bankDesc
  donateUrl
  payBankWithCard
  staffOwnIban
  staffIbanDonor
  staffCashTrust
  staffDisappearing
  staffNewNumbers
  staffInstRemind
  staffInstTime
  botAfterPayment
  botCancelText
  botLimitText
  botHandoffText
  botFallbackText
  botFallbackWait
  botTimeBudget
  botMaxSteps
  botReactionConfirm
  botNotifyNumbers
  botHandoffWords
  botLangCurrency
  botInstructions
  botOptoutText
  memEnabled
  memAfterHours
  workersMax
  workersReserved
  presenceOn
  syncGapOn
  memWindowFrom
  memWindowTo
  botReactions
  botVoice
  botVoiceMax
  botWidgets
  benefCertNotify
  benefCertText
  remEnabled
  remTime
  remMax
  staffOn
  donorMsgsTo
  donorMsgsPhone
  refMsgs
  refNotify
  staffDonorText
  refCertNotify
  refCertText
  staffCertMax
  staffQueryOn
  staffQueryPreview
  staffQueryMax
  emailVerify
  verifyTtl
  verifyMaxFails
  verifyPhoneChannel
  verifyFailText
  verifyMsg
  botSiteSearch
  botSiteTypes
  botSiteExclude
  mirrorGroup
  mirrorEnabled
  notifyToGroup
  connections {
    id
    label
    source
    sources {
      value
      label
    }
    typeLabel
    baseUrl
    instance
    hasApiKey
    selfChat
    state
    virtual
    usable
    chats
    lastWebhookAt {
      relative
    }
  }
  archived {
    id
    label
    into
    archivedAt {
      label
    }
  }
  labels {
    id
    name
    color
  }
  botThink {
    role
    label
    level
  }
  botPersonRules
  botGroups {
    id
    level
    trigger
  }
  context {
    mailOn
    connectionsUrl
    certificatesOn
    donateOn
    rolesOn
    aiOn
    aiReady
    aiProblem
    aiProviders {
      value
      label
    }
    aiUsageMonth
    aiUsageCalls
    aiUsageTokens
    aiUsageCost
    imagesOn
    imagesPlugin
    siteName
    timezone
    openNow
    agents
    newSource
    newSources {
      value
      label
    }
    donationTypes {
      value
      label
    }
    postTypes {
      name
      label
      auto
    }
    thinkingLevels {
      value
      label
    }
    mirrorError
    pricePreview
    defaults {
      msgDonationPending
      msgDonationDone
      msgReceipt
      bankText
      bankHolder
      bankIban
      donateUrl
      cancelText
      handoffWords
      benefCertText
      refCertText
      verifyFailText
      verifyMsg
    }
  }
}`},Ei={id:`fcf822c88cda28ecc764979d299ead1ea4a4a9553aa9d48d7da15e341b174799`,name:`FlxChatSuggest`,kind:`mutation`,plugin:`flx-chat`,document:`mutation FlxChatSuggest($input: FlxChatSuggestInput!) {
  flxChatSuggest(input: $input) {
    text
    errors {
      code
      message
      field
    }
  }
}`},Di={id:`a4159e6fd22eb66344af1cd495de716d68609093fce0956e7b53295cac0fd54d`,name:`FlxChatSystemChecks`,kind:`query`,plugin:`flx-chat`,document:`query FlxChatSystemChecks {
  flxChatSystemChecks {
    id
    group
    label
    status
    message
    actionUrl
    actionLabel
  }
}`},Oi={id:`4b52e6518bc99b78a9042d7953eb967084b4de59bfebb82920590cf761047cc8`,name:`FlxChatTestSeed`,kind:`mutation`,plugin:`flx-chat`,document:`mutation FlxChatTestSeed($input: FlxChatTestSeedInput!) {
  flxChatTestSeed(input: $input) {
    shared
    tabs {
      role
      label
      name
      phone
    }
    message
    errors {
      code
      message
      field
    }
  }
}`},ki={id:`71df79c1fc29f7cc50510104a27ff6a157f4cc9556514d5bc8bd5b1833577bf3`,name:`FlxChatTestTurn`,kind:`mutation`,plugin:`flx-chat`,document:`mutation FlxChatTestTurn($input: FlxChatTestTurnInput!) {
  flxChatTestTurn(input: $input) {
    replies {
      text
      auto
      image
    }
    files {
      name
      data
    }
    outbox {
      to
      name
      role
      text
    }
    calls {
      tool
      args
      result
      ok
    }
    trace
    reaction
    handoff
    state
    background {
      ...FlxChatTestBackgroundFields
    }
    usage {
      ...FlxChatAiUsageFields
    }
    userText
    month {
      ...FlxChatMonthFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxChatAiUsageFields on FlxChatAiUsage {
  tokensIn
  tokensOut
  calls
  cost
  estimated
  model
  cacheRead
  cacheWrite
  fullCost
  context {
    total
    calls
    parts {
      name
      tokens
      percent
    }
    heads {
      name
      tokens
    }
    tools {
      name
      tokens
    }
  }
}

fragment FlxChatMonthFields on FlxChatAiUsage {
  tokensIn
  tokensOut
  calls
  cost
}

fragment FlxChatTestBackgroundFields on FlxChatTestBackground {
  code {
    code
    to
    channel
    until
  }
  donations {
    index
    databaseId
    title
    amount
    method
    status
    date
    sample
  }
  memory {
    value
    label
  }
  reminders {
    title
    task
    when
    next
  }
  reminderDraft
  phones
  emails
  locked
}`},Ai={id:`2e591858d54938bb6164aba17dc8fb71a7f017a7f5a43cd507427bca67c18867`,name:`FlxChatTyping`,kind:`mutation`,plugin:`flx-chat`,document:`mutation FlxChatTyping($input: FlxChatTypingInput!) {
  flxChatTyping(input: $input) {
    ok
  }
}`},ji={id:`534a03dac063d44a53eef05083daf89d20baff022eab2c211d8aff6a1e049f69`,name:`FlxChatUpdate`,kind:`mutation`,plugin:`flx-chat`,document:`mutation FlxChatUpdate($input: FlxChatUpdateInput!) {
  flxChatUpdate(input: $input) {
    chat {
      ...FlxChatFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxChatFields on FlxChat {
  databaseId
  connectionId
  replyConnectionId
  replyConnectionPinned
  jid
  phoneDigits
  phoneFmt
  channel
  title
  name
  pushName
  avatarUrl
  labels
  notes
  status
  assignedTo
  unread
  pinned
  lastMs
  lastInMs
  group
  typing
  rev
  createdMs
  unknownName
  blocked
  optOut
  bot
  botBusy
  ai
  staffUser
  lastMessage {
    dir
    type
    body
    status
    user
  }
}`},Mi={id:`2d21657287023ad05f74a6101f3841c1c547cc832d6b89ce5b62c471687b013f`,name:`FlxChatUpdates`,kind:`query`,plugin:`flx-chat`,document:`query FlxChatUpdates($since: String!, $after: Int, $chatId: ID, $afterChat: Int) {
  flxChatUpdates(
    since: $since
    after: $after
    chatId: $chatId
    afterChat: $afterChat
  ) {
    rev
    continueRev
    continueId
    truncated
    messagesTruncated
    unread
    chats {
      ...FlxChatFields
    }
    messages {
      ...FlxChatMessageFields
    }
    incoming {
      databaseId
      chatId
      title
      body
    }
    connections {
      id
      label
      color
      state
    }
  }
}

fragment FlxChatFields on FlxChat {
  databaseId
  connectionId
  replyConnectionId
  replyConnectionPinned
  jid
  phoneDigits
  phoneFmt
  channel
  title
  name
  pushName
  avatarUrl
  labels
  notes
  status
  assignedTo
  unread
  pinned
  lastMs
  lastInMs
  group
  typing
  rev
  createdMs
  unknownName
  blocked
  optOut
  bot
  botBusy
  ai
  staffUser
  lastMessage {
    dir
    type
    body
    status
    user
  }
}

fragment FlxChatMessageFields on FlxChatMessage {
  databaseId
  chatId
  wa
  dir
  type
  body
  status
  error
  author
  authorId
  source
  sender
  ts
  rev
  edited
  deleted
  deletion {
    scope
    by
    at {
      label
      relative
    }
    empty
  }
  revokeUntil {
    timestamp
  }
  linkPreviewSkipped
  rcheck {
    verdict
    summary
  }
  media {
    ptt
    ready
    secs
    file {
      url
      name
      mime
      size
    }
  }
  quoted {
    databaseId
    dir
    type
    body
    author
  }
  reactions {
    side
    emoji
  }
  vcardPhone
  vcards {
    name
    phone
  }
}`},Ni={id:`ba4fa174d5bdd97ca3209810ab4de27e0973096ac45bef516750aae95af835e3`,name:`FlxChatWebhookUrlReveal`,kind:`mutation`,plugin:`flx-chat`,document:`mutation FlxChatWebhookUrlReveal($input: FlxChatWebhookUrlRevealInput!) {
  flxChatWebhookUrlReveal(input: $input) {
    url
    errors {
      code
      message
      field
    }
  }
}`},Pi={id:`61294f7a47cb7e5d55e35fa7537ac944ad4e3b1d0ddef1e0a45bda1de654e65f`,name:`FlxCommerceBankSettingsSave`,kind:`mutation`,plugin:`flx-commerce`,document:`mutation FlxCommerceBankSettingsSave($input: FlxCommerceBankSettingsSaveInput!) {
  flxCommerceBankSettingsSave(input: $input) {
    settings {
      enabled
      title
      iban
    }
    errors {
      code
      message
      field
    }
  }
}`},Fi={id:`c0199e7a7f1c8a4f683636ec9edeb4e5fb20834497e197e6e3478174e525635b`,name:`FlxCommerceCustomer`,kind:`query`,plugin:`flx-commerce`,document:`query FlxCommerceCustomer($id: ID!) {
  flxCommerceCustomer(id: $id) {
    ...FlxCommerceCustomerRow
    openOrders
    addresses {
      kind
      text
    }
    products {
      productId
      name
      quantity
      total {
        ...FlxCommerceMoney
      }
    }
    recentOrders {
      id
      number
      status
      statusLabel
      paid
      url
      total {
        ...FlxCommerceMoney
      }
      createdAt {
        ...FlxCommerceWhen
      }
    }
    timeline {
      type
      label
      title
      text
      url
      paid
      at {
        ...FlxCommerceWhen
      }
    }
  }
}

fragment FlxCommerceCustomerRow on FlxCommerceCustomer {
  id
  name
  email
  phone
  city
  orders
  userId
  guest
  note
  total {
    ...FlxCommerceMoney
  }
  firstAt {
    ...FlxCommerceWhen
  }
  lastAt {
    ...FlxCommerceWhen
  }
  lastDay
  lastOrderUrl
}

fragment FlxCommerceMoney on FlxMoney {
  amount
  currency
  formatted
}

fragment FlxCommerceWhen on FlxDateTime {
  iso
  timestamp
  label
  relative
}`},Ii={id:`b3fe03c1b02e9c6d015275ad990f79b526aac70e397a000ccb3e83afbf823d6c`,name:`FlxCommerceCustomerNote`,kind:`mutation`,plugin:`flx-commerce`,document:`mutation FlxCommerceCustomerNote($input: FlxCommerceCustomerNoteInput!) {
  flxCommerceCustomerNote(input: $input) {
    customer {
      id
      note
    }
    errors {
      code
      message
      field
    }
  }
}`},Li={id:`949a5d7315f6db48d6a42ddf2700eb46295a8e9bc836891b273943069a714bc1`,name:`FlxCommerceCustomers`,kind:`query`,plugin:`flx-commerce`,document:`query FlxCommerceCustomers($first: Int = 25, $after: String, $search: String, $segment: FlxCommerceSegment, $orderby: FlxCommerceCustomerSort, $order: FlxCommerceSortDirection) {
  flxCommerceCustomers(
    first: $first
    after: $after
    search: $search
    segment: $segment
    orderby: $orderby
    order: $order
  ) {
    nodes {
      ...FlxCommerceCustomerRow
    }
    pageInfo {
      hasNextPage
      endCursor
    }
    totalCount
  }
  flxCommerceCustomerCounts {
    all
    repeat
    vip
    lapsed
    new
    built
    builtAt {
      ...FlxCommerceWhen
    }
    spent {
      ...FlxCommerceMoney
    }
    ltv {
      ...FlxCommerceMoney
    }
  }
  flxCommerceMoneyFormat {
    symbol
    position
    decimal
    thousand
  }
}

fragment FlxCommerceCustomerRow on FlxCommerceCustomer {
  id
  name
  email
  phone
  city
  orders
  userId
  guest
  note
  total {
    ...FlxCommerceMoney
  }
  firstAt {
    ...FlxCommerceWhen
  }
  lastAt {
    ...FlxCommerceWhen
  }
  lastDay
  lastOrderUrl
}

fragment FlxCommerceMoney on FlxMoney {
  amount
  currency
  formatted
}

fragment FlxCommerceWhen on FlxDateTime {
  iso
  timestamp
  label
  relative
}`},Ri={id:`48c26ee86009532b22868209d6f06b8fc9e7a5feecf91be19a16fb557d8b68b2`,name:`FlxCommerceCustomersRebuild`,kind:`mutation`,plugin:`flx-commerce`,document:`mutation FlxCommerceCustomersRebuild($input: FlxCommerceCustomersRebuildInput!) {
  flxCommerceCustomersRebuild(input: $input) {
    done
    page
    scanned
    total
    errors {
      code
      message
      field
    }
  }
}`},zi={id:`22a97eab0cfd9c64f871c4ebbc98c0372ffcd2a413faf4fae7c3dde39172f2f5`,name:`FlxCommerceRenewalsRun`,kind:`mutation`,plugin:`flx-commerce`,document:`mutation FlxCommerceRenewalsRun($input: FlxCommerceRenewalsRunInput!) {
  flxCommerceRenewalsRun(input: $input) {
    status {
      ran
      at {
        ...FlxCommerceWhen
      }
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxCommerceWhen on FlxDateTime {
  iso
  timestamp
  label
  relative
}`},Bi={id:`4844d5ee6b1043e25f813fb8cadecc86935ca4b89b0549150e96afacb714c572`,name:`FlxCommerceReport`,kind:`query`,plugin:`flx-commerce`,document:`query FlxCommerceReport($preset: FlxCommerceReportPreset, $from: String, $to: String) {
  flxCommerceReport(preset: $preset, from: $from, to: $to) {
    from
    to
    orders
    items
    customers
    newCustomers
    revenue {
      ...FlxCommerceMoney
    }
    gross {
      ...FlxCommerceMoney
    }
    refunds {
      ...FlxCommerceMoney
    }
    shipping {
      ...FlxCommerceMoney
    }
    tax {
      ...FlxCommerceMoney
    }
    discount {
      ...FlxCommerceMoney
    }
    aov {
      ...FlxCommerceMoney
    }
    revenueDelta
    ordersDelta
    itemsDelta
    aovDelta
    counted
  }
  flxCommerceMoneyFormat {
    symbol
    position
    decimal
    thousand
  }
}

fragment FlxCommerceMoney on FlxMoney {
  amount
  currency
  formatted
}`},Vi={id:`560fe32dc0005f816d2f29f6676a51eaec9cd689cf487798f4349af6e646e038`,name:`FlxCommerceReportCategories`,kind:`query`,plugin:`flx-commerce`,document:`query FlxCommerceReportCategories($first: Int = 50, $preset: FlxCommerceReportPreset, $from: String, $to: String) {
  flxCommerceReportCategories(
    first: $first
    preset: $preset
    from: $from
    to: $to
  ) {
    nodes {
      name
      quantity
      total {
        ...FlxCommerceMoney
      }
    }
  }
}

fragment FlxCommerceMoney on FlxMoney {
  amount
  currency
  formatted
}`},Hi={id:`244f0f2ab11dc4106b2fb7a59bef2c7f1c955814dc2a32b6feb5e1769b6c394a`,name:`FlxCommerceReportDays`,kind:`query`,plugin:`flx-commerce`,document:`query FlxCommerceReportDays($first: Int = 50, $after: String, $preset: FlxCommerceReportPreset, $from: String, $to: String) {
  flxCommerceReportDays(
    first: $first
    after: $after
    preset: $preset
    from: $from
    to: $to
  ) {
    nodes {
      date
      orders
      revenue {
        ...FlxCommerceMoney
      }
    }
    pageInfo {
      hasNextPage
      endCursor
    }
  }
}

fragment FlxCommerceMoney on FlxMoney {
  amount
  currency
  formatted
}`},Ui={id:`63b9b0b2ff047347c67e785059743dbc65016d1fa43c1ddf9fb9788a10595b7f`,name:`FlxCommerceReportMethods`,kind:`query`,plugin:`flx-commerce`,document:`query FlxCommerceReportMethods($first: Int = 50, $preset: FlxCommerceReportPreset, $from: String, $to: String) {
  flxCommerceReportMethods(first: $first, preset: $preset, from: $from, to: $to) {
    nodes {
      title
      orders
      total {
        ...FlxCommerceMoney
      }
    }
  }
}

fragment FlxCommerceMoney on FlxMoney {
  amount
  currency
  formatted
}`},Wi={id:`58f73e0318e83d348499bdd32e8943970619767d6bf3a721f6c4ecb5f6d07e03`,name:`FlxCommerceReportProducts`,kind:`query`,plugin:`flx-commerce`,document:`query FlxCommerceReportProducts($first: Int = 50, $after: String, $preset: FlxCommerceReportPreset, $from: String, $to: String) {
  flxCommerceReportProducts(
    first: $first
    after: $after
    preset: $preset
    from: $from
    to: $to
  ) {
    nodes {
      productId
      name
      quantity
      total {
        ...FlxCommerceMoney
      }
    }
    pageInfo {
      hasNextPage
      endCursor
    }
  }
}

fragment FlxCommerceMoney on FlxMoney {
  amount
  currency
  formatted
}`},Gi={id:`949172de37b35632b379869d1dce3e07b563108eb5c9f41a6df6229b98ccad27`,name:`FlxCommerceSettings`,kind:`query`,plugin:`flx-commerce`,document:`query FlxCommerceSettings {
  flxCommerceSettings {
    paidStatuses
    excludeDonations
    lowStock
    hideCompany
    hideAddress2
    virtualNoAddress
    orderNotes
    stickyPay
    freeShipBar
    freeShipAmount
    receiptMaxMb
    receiptNotify
    deferToDonate
    cancelAfterDays
    feed
    feedBrand
    feedUrl
    notifyCustomerWa
    notifyAdminPhone
    notifyAdminOrder
    subRenewDays
    subGraceDays
    hiddenRedirect
    cardProviders
    whatsappReady
    donateCart
    donateHavale
    orderStatuses {
      slug
      label
    }
    freeShipThreshold {
      ...FlxCommerceMoney
    }
  }
  flxCommerceBankSettings {
    enabled
    title
    description
    holder
    iban
    bank
    refFormat
    refPrefix
  }
  flxCommerceRenewalStatus {
    ran
    at {
      ...FlxCommerceWhen
    }
  }
}

fragment FlxCommerceMoney on FlxMoney {
  amount
  currency
  formatted
}

fragment FlxCommerceWhen on FlxDateTime {
  iso
  timestamp
  label
  relative
}`},Ki={id:`a31d85f24dc49cba6c9609c7e7ff0124e4a430d3291496e06802e10e2c3d2631`,name:`FlxCommerceSettingsSave`,kind:`mutation`,plugin:`flx-commerce`,document:`mutation FlxCommerceSettingsSave($input: FlxCommerceSettingsSaveInput!) {
  flxCommerceSettingsSave(input: $input) {
    settings {
      feed
      feedUrl
      lowStock
    }
    errors {
      code
      message
      field
    }
  }
}`},qi={id:`de7c0f24ec85c8c4038a0d976626583fba2a2aadee0b7906d72e6c1bf0232c8f`,name:`FlxCommerceSubscriptionCancel`,kind:`mutation`,plugin:`flx-commerce`,document:`mutation FlxCommerceSubscriptionCancel($input: FlxCommerceSubscriptionCancelInput!) {
  flxCommerceSubscriptionCancel(input: $input) {
    subscription {
      id
      status
    }
    errors {
      code
      message
      field
    }
  }
}`},Ji={id:`d6b5f7be12da26092350d600ab77058dc1a2b190334ec09f4438d0746e2ea23d`,name:`FlxCommerceSubscriptionEnd`,kind:`mutation`,plugin:`flx-commerce`,document:`mutation FlxCommerceSubscriptionEnd($input: FlxCommerceSubscriptionEndInput!) {
  flxCommerceSubscriptionEnd(input: $input) {
    subscription {
      id
      status
    }
    errors {
      code
      message
      field
    }
  }
}`},Yi={id:`e85eaec5673a9994d2280b7e85099ad23cc40654ed360b7d450ed89bafa7180d`,name:`FlxCommerceSubscriptionRenew`,kind:`mutation`,plugin:`flx-commerce`,document:`mutation FlxCommerceSubscriptionRenew($input: FlxCommerceSubscriptionRenewInput!) {
  flxCommerceSubscriptionRenew(input: $input) {
    subscription {
      ...FlxCommerceSubscriptionRow
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxCommerceMoney on FlxMoney {
  amount
  currency
  formatted
}

fragment FlxCommerceSubscriptionRow on FlxCommerceSubscription {
  id
  status
  hasAccess
  autoRenew
  autoCharge
  userId
  email
  name
  productId
  productName
  productUrl
  period
  paymentMethod
  parentOrderId
  lastOrderId
  renewalOrderId
  renewals
  renewNow
  payUrl
  lastOrderUrl
  cardLabel
  endReason
  whenLabel
  orderLinks {
    number
    url
    role
  }
  amount {
    ...FlxCommerceMoney
  }
  startedAt {
    ...FlxCommerceWhen
  }
  periodEnd {
    ...FlxCommerceWhen
  }
  cancelledAt {
    ...FlxCommerceWhen
  }
  endedAt {
    ...FlxCommerceWhen
  }
  nextChargeAt {
    ...FlxCommerceWhen
  }
  createdAt {
    ...FlxCommerceWhen
  }
}

fragment FlxCommerceWhen on FlxDateTime {
  iso
  timestamp
  label
  relative
}`},Xi={id:`3e20e29374383cc76bfbde64652dc6cf03ee65a286126055514ab5d4b1b499cf`,name:`FlxCommerceSubscriptionResume`,kind:`mutation`,plugin:`flx-commerce`,document:`mutation FlxCommerceSubscriptionResume($input: FlxCommerceSubscriptionResumeInput!) {
  flxCommerceSubscriptionResume(input: $input) {
    subscription {
      id
      status
    }
    errors {
      code
      message
      field
    }
  }
}`},Zi={id:`876d4d16ba8d678a2a4404b105e876d736d444024b55623db2b24fe79ed98b98`,name:`FlxCommerceSubscriptions`,kind:`query`,plugin:`flx-commerce`,document:`query FlxCommerceSubscriptions($first: Int = 25, $after: String, $search: String, $status: FlxCommerceSubscriptionStatus) {
  flxCommerceSubscriptions(
    first: $first
    after: $after
    search: $search
    status: $status
  ) {
    nodes {
      ...FlxCommerceSubscriptionRow
    }
    pageInfo {
      hasNextPage
      endCursor
    }
    totalCount
  }
  flxCommerceSubscriptionCounts {
    all
    pending
    active
    pastDue
    cancelled
    expired
    due
    mrr {
      ...FlxCommerceMoney
    }
  }
  flxCommerceMoneyFormat {
    symbol
    position
    decimal
    thousand
  }
}

fragment FlxCommerceMoney on FlxMoney {
  amount
  currency
  formatted
}

fragment FlxCommerceSubscriptionRow on FlxCommerceSubscription {
  id
  status
  hasAccess
  autoRenew
  autoCharge
  userId
  email
  name
  productId
  productName
  productUrl
  period
  paymentMethod
  parentOrderId
  lastOrderId
  renewalOrderId
  renewals
  renewNow
  payUrl
  lastOrderUrl
  cardLabel
  endReason
  whenLabel
  orderLinks {
    number
    url
    role
  }
  amount {
    ...FlxCommerceMoney
  }
  startedAt {
    ...FlxCommerceWhen
  }
  periodEnd {
    ...FlxCommerceWhen
  }
  cancelledAt {
    ...FlxCommerceWhen
  }
  endedAt {
    ...FlxCommerceWhen
  }
  nextChargeAt {
    ...FlxCommerceWhen
  }
  createdAt {
    ...FlxCommerceWhen
  }
}

fragment FlxCommerceWhen on FlxDateTime {
  iso
  timestamp
  label
  relative
}`},Qi={id:`dbd3b4111139199da36ac40643be1ac8e11e215eae27676acb9e759b5777be52`,name:`FlxCommerceSummary`,kind:`query`,plugin:`flx-commerce`,document:`query FlxCommerceSummary($days: Int) {
  flxCommerceSummary(days: $days) {
    days
    from
    to
    awaiting
    customers
    newCustomers
    orders
    items
    revenue {
      ...FlxCommerceMoney
    }
    aov {
      ...FlxCommerceMoney
    }
    revenueDelta
    ordersDelta
    aovDelta
    itemsDelta
    series {
      date
      orders
      revenue {
        ...FlxCommerceMoney
      }
    }
    lowStock {
      id
      name
      sku
      stock
      url
    }
    lowStockThreshold
    period
    awaitingOrders {
      id
      number
      name
      method
      ago
      total
      receiptIn
      statusLabel
      url
    }
  }
  flxCommerceMoneyFormat {
    symbol
    position
    decimal
    thousand
  }
  flxCommerceReceipts(first: 20) {
    nodes {
      id
      number
      name
      email
      reference
      status
      statusLabel
      files {
        name
        url
      }
      total {
        ...FlxCommerceMoney
      }
      createdAt {
        ...FlxCommerceWhen
      }
    }
    pageInfo {
      hasNextPage
      endCursor
    }
    totalCount
  }
}

fragment FlxCommerceMoney on FlxMoney {
  amount
  currency
  formatted
}

fragment FlxCommerceWhen on FlxDateTime {
  iso
  timestamp
  label
  relative
}`},$i={id:`67308775dff2b1f6555ad588ba7efc1492bee92a6a91913bb0f302535a6d2a59`,name:`FlxCrmChatCleanup`,kind:`query`,plugin:`flx-crm`,document:`query FlxCrmChatCleanup {
  flxCrmChatCleanup {
    contacts
    messageEvents
    names
  }
}`},ea={id:`4595a095fcf04e032e8f2423afd50509853eb343a05f165313952c28c054615d`,name:`FlxCrmChatCleanupRun`,kind:`mutation`,plugin:`flx-crm`,document:`mutation FlxCrmChatCleanupRun($input: FlxCrmChatCleanupRunInput!) {
  flxCrmChatCleanupRun(input: $input) {
    result {
      contactsDeleted
      eventsDeleted
      left
    }
    errors {
      ...FlxCrmUserError
    }
  }
}

fragment FlxCrmUserError on FlxUserError {
  code
  message
  field
}`},ta={id:`1e91260e91cb14354fcf6343416ffbcd5f6750eedd314080bfe027b08f2acf35`,name:`FlxCrmContact`,kind:`query`,plugin:`flx-crm`,document:`query FlxCrmContact($id: ID!) {
  flxContact(id: $id) {
    ...FlxCrmContactCard
  }
}

fragment FlxCrmContactCard on FlxContact {
  ...FlxCrmContactRow
  rawName
  country
  source
  sourceLabel
  utmSource
  utmCampaign
  userId
  ownerId
  ownerName
  note
  paidDays
  firstPaidAt {
    ...FlxCrmWhen
  }
  avgGapDays
  rfm {
    recency
    frequency
    monetary
  }
  consentAt {
    ...FlxCrmWhen
  }
  editUrl
  sources {
    label
    url
    date
  }
  sections {
    ...FlxCrmPersonSection
  }
}

fragment FlxCrmContactRow on FlxContact {
  id
  databaseId
  name
  email
  phone {
    e164
    display
  }
  avatar
  company
  city
  roles
  donations
  orders
  segment
  segmentLabel
  ltv {
    ...FlxCrmMoney
  }
  churn
  atRisk
  status
  lastActivityAt {
    ...FlxCrmWhen
  }
  lastPaidAt {
    ...FlxCrmWhen
  }
  createdAt {
    ...FlxCrmWhen
  }
  consent {
    email
    sms
    whatsapp
    ads
  }
  tags {
    ...FlxCrmTag
  }
}

fragment FlxCrmMoney on FlxMoney {
  amount
  currency
  formatted
}

fragment FlxCrmPersonSection on FlxPersonSection {
  id
  title
  placement
  package
  blocks {
    kind
    text
    columns
    items {
      label
      value
      url
      meta
      primary
    }
    rows {
      cells
      url
      label
      meta
    }
  }
}

fragment FlxCrmTag on FlxTag {
  databaseId
  name
  color
  count
}

fragment FlxCrmWhen on FlxDateTime {
  iso
  timestamp
  label
  relative
}`},na={id:`d64b39e87439228efb39cf454ec4b8156cf3e0fd2704751e0c30f58a4d4e8698`,name:`FlxCrmContactBulk`,kind:`mutation`,plugin:`flx-crm`,document:`mutation FlxCrmContactBulk($input: FlxContactBulkInput!) {
  flxContactBulk(input: $input) {
    changed
    errors {
      ...FlxCrmUserError
    }
  }
}

fragment FlxCrmUserError on FlxUserError {
  code
  message
  field
}`},ra={id:`7a45e11108a56fdc5bfd5a7d1cc12e4cd8864f44b77e658e6af222ac743fe1ad`,name:`FlxCrmContactCreate`,kind:`mutation`,plugin:`flx-crm`,document:`mutation FlxCrmContactCreate($input: FlxContactCreateInput!) {
  flxContactCreate(input: $input) {
    contact {
      ...FlxCrmContactCard
    }
    existed
    errors {
      ...FlxCrmUserError
    }
  }
}

fragment FlxCrmContactCard on FlxContact {
  ...FlxCrmContactRow
  rawName
  country
  source
  sourceLabel
  utmSource
  utmCampaign
  userId
  ownerId
  ownerName
  note
  paidDays
  firstPaidAt {
    ...FlxCrmWhen
  }
  avgGapDays
  rfm {
    recency
    frequency
    monetary
  }
  consentAt {
    ...FlxCrmWhen
  }
  editUrl
  sources {
    label
    url
    date
  }
  sections {
    ...FlxCrmPersonSection
  }
}

fragment FlxCrmContactRow on FlxContact {
  id
  databaseId
  name
  email
  phone {
    e164
    display
  }
  avatar
  company
  city
  roles
  donations
  orders
  segment
  segmentLabel
  ltv {
    ...FlxCrmMoney
  }
  churn
  atRisk
  status
  lastActivityAt {
    ...FlxCrmWhen
  }
  lastPaidAt {
    ...FlxCrmWhen
  }
  createdAt {
    ...FlxCrmWhen
  }
  consent {
    email
    sms
    whatsapp
    ads
  }
  tags {
    ...FlxCrmTag
  }
}

fragment FlxCrmMoney on FlxMoney {
  amount
  currency
  formatted
}

fragment FlxCrmPersonSection on FlxPersonSection {
  id
  title
  placement
  package
  blocks {
    kind
    text
    columns
    items {
      label
      value
      url
      meta
      primary
    }
    rows {
      cells
      url
      label
      meta
    }
  }
}

fragment FlxCrmTag on FlxTag {
  databaseId
  name
  color
  count
}

fragment FlxCrmUserError on FlxUserError {
  code
  message
  field
}

fragment FlxCrmWhen on FlxDateTime {
  iso
  timestamp
  label
  relative
}`},ia={id:`e5ac09b6da29cd8a29870ad1eeecceb4e0930a083afacb5cb0f0823727443497`,name:`FlxCrmContactDelete`,kind:`mutation`,plugin:`flx-crm`,document:`mutation FlxCrmContactDelete($input: FlxContactDeleteInput!) {
  flxContactDelete(input: $input) {
    deletedId
    errors {
      ...FlxCrmUserError
    }
  }
}

fragment FlxCrmUserError on FlxUserError {
  code
  message
  field
}`},aa={id:`5b37df020f5fcf7eb644d59e7d43255a10daf12b3e1e81becfe80e6be2b63666`,name:`FlxCrmContactMerge`,kind:`mutation`,plugin:`flx-crm`,document:`mutation FlxCrmContactMerge($input: FlxContactMergeInput!) {
  flxContactMerge(input: $input) {
    merged
    contact {
      id
      databaseId
    }
    errors {
      ...FlxCrmUserError
    }
  }
}

fragment FlxCrmUserError on FlxUserError {
  code
  message
  field
}`},oa={id:`116e9fc4755e4e5cab8e4bd48f39182c726074a0222753b61423a246cb0e0d88`,name:`FlxCrmContacts`,kind:`query`,plugin:`flx-crm`,document:`query FlxCrmContacts($filter: FlxContactFilterInput, $orderBy: FlxContactOrderBy, $order: FlxContactOrder, $first: Int = 25, $after: String) {
  flxContacts(
    filter: $filter
    orderBy: $orderBy
    order: $order
    first: $first
    after: $after
  ) {
    totalCount
    nodes {
      ...FlxCrmContactRow
    }
    pageInfo {
      hasNextPage
      hasPreviousPage
      startCursor
      endCursor
    }
  }
}

fragment FlxCrmContactRow on FlxContact {
  id
  databaseId
  name
  email
  phone {
    e164
    display
  }
  avatar
  company
  city
  roles
  donations
  orders
  segment
  segmentLabel
  ltv {
    ...FlxCrmMoney
  }
  churn
  atRisk
  status
  lastActivityAt {
    ...FlxCrmWhen
  }
  lastPaidAt {
    ...FlxCrmWhen
  }
  createdAt {
    ...FlxCrmWhen
  }
  consent {
    email
    sms
    whatsapp
    ads
  }
  tags {
    ...FlxCrmTag
  }
}

fragment FlxCrmMoney on FlxMoney {
  amount
  currency
  formatted
}

fragment FlxCrmTag on FlxTag {
  databaseId
  name
  color
  count
}

fragment FlxCrmWhen on FlxDateTime {
  iso
  timestamp
  label
  relative
}`},sa={id:`77a9de7228db47e08446983a9cafae90890c4f22cc72a8c53491476ecaaa1991`,name:`FlxCrmContactUpdate`,kind:`mutation`,plugin:`flx-crm`,document:`mutation FlxCrmContactUpdate($input: FlxContactUpdateInput!) {
  flxContactUpdate(input: $input) {
    contact {
      ...FlxCrmContactCard
    }
    errors {
      ...FlxCrmUserError
    }
  }
}

fragment FlxCrmContactCard on FlxContact {
  ...FlxCrmContactRow
  rawName
  country
  source
  sourceLabel
  utmSource
  utmCampaign
  userId
  ownerId
  ownerName
  note
  paidDays
  firstPaidAt {
    ...FlxCrmWhen
  }
  avgGapDays
  rfm {
    recency
    frequency
    monetary
  }
  consentAt {
    ...FlxCrmWhen
  }
  editUrl
  sources {
    label
    url
    date
  }
  sections {
    ...FlxCrmPersonSection
  }
}

fragment FlxCrmContactRow on FlxContact {
  id
  databaseId
  name
  email
  phone {
    e164
    display
  }
  avatar
  company
  city
  roles
  donations
  orders
  segment
  segmentLabel
  ltv {
    ...FlxCrmMoney
  }
  churn
  atRisk
  status
  lastActivityAt {
    ...FlxCrmWhen
  }
  lastPaidAt {
    ...FlxCrmWhen
  }
  createdAt {
    ...FlxCrmWhen
  }
  consent {
    email
    sms
    whatsapp
    ads
  }
  tags {
    ...FlxCrmTag
  }
}

fragment FlxCrmMoney on FlxMoney {
  amount
  currency
  formatted
}

fragment FlxCrmPersonSection on FlxPersonSection {
  id
  title
  placement
  package
  blocks {
    kind
    text
    columns
    items {
      label
      value
      url
      meta
      primary
    }
    rows {
      cells
      url
      label
      meta
    }
  }
}

fragment FlxCrmTag on FlxTag {
  databaseId
  name
  color
  count
}

fragment FlxCrmUserError on FlxUserError {
  code
  message
  field
}

fragment FlxCrmWhen on FlxDateTime {
  iso
  timestamp
  label
  relative
}`},ca={id:`38a29d9d9b83fb642e3e94ebb60f40e6b9ba2f7ce732abec9374495dd9bdba7e`,name:`FlxCrmDuplicates`,kind:`query`,plugin:`flx-crm`,document:`query FlxCrmDuplicates {
  flxContactDuplicates {
    why
    items {
      usedBy
      contact {
        ...FlxCrmContactRow
      }
    }
  }
}

fragment FlxCrmContactRow on FlxContact {
  id
  databaseId
  name
  email
  phone {
    e164
    display
  }
  avatar
  company
  city
  roles
  donations
  orders
  segment
  segmentLabel
  ltv {
    ...FlxCrmMoney
  }
  churn
  atRisk
  status
  lastActivityAt {
    ...FlxCrmWhen
  }
  lastPaidAt {
    ...FlxCrmWhen
  }
  createdAt {
    ...FlxCrmWhen
  }
  consent {
    email
    sms
    whatsapp
    ads
  }
  tags {
    ...FlxCrmTag
  }
}

fragment FlxCrmMoney on FlxMoney {
  amount
  currency
  formatted
}

fragment FlxCrmTag on FlxTag {
  databaseId
  name
  color
  count
}

fragment FlxCrmWhen on FlxDateTime {
  iso
  timestamp
  label
  relative
}`},la={id:`842f7ab05afbd341a9e00a9b405054a5b72ba01ff65668f3754105afe99df2e1`,name:`FlxCrmEventAdd`,kind:`mutation`,plugin:`flx-crm`,document:`mutation FlxCrmEventAdd($input: FlxContactEventAddInput!) {
  flxContactEventAdd(input: $input) {
    event {
      ...FlxCrmEvent
    }
    contact {
      id
      lastActivityAt {
        ...FlxCrmWhen
      }
    }
    errors {
      ...FlxCrmUserError
    }
  }
}

fragment FlxCrmEvent on FlxContactEvent {
  databaseId
  contactId
  contactName
  type
  typeLabel
  icon
  source
  title
  body
  amount {
    ...FlxCrmMoney
  }
  paid
  status
  url
  userName
  at {
    ...FlxCrmWhen
  }
  answers {
    question
    answer
  }
  deletable
}

fragment FlxCrmMoney on FlxMoney {
  amount
  currency
  formatted
}

fragment FlxCrmUserError on FlxUserError {
  code
  message
  field
}

fragment FlxCrmWhen on FlxDateTime {
  iso
  timestamp
  label
  relative
}`},ua={id:`a76a713193a0c8d25b06c56932ac7a945251d1c2966e1e35351c2b154124d10d`,name:`FlxCrmEventDelete`,kind:`mutation`,plugin:`flx-crm`,document:`mutation FlxCrmEventDelete($input: FlxContactEventDeleteInput!) {
  flxContactEventDelete(input: $input) {
    deletedId
    errors {
      ...FlxCrmUserError
    }
  }
}

fragment FlxCrmUserError on FlxUserError {
  code
  message
  field
}`},da={id:`de578536b073d90339ee7d16b5217e5660676b0afc14941909d6006dacd6347c`,name:`FlxCrmGathering`,kind:`query`,plugin:`flx-crm`,document:`query FlxCrmGathering($id: Int!) {
  flxGathering(id: $id) {
    ...FlxCrmGatheringDetail
  }
}

fragment FlxCrmGatheringCard on FlxGathering {
  databaseId
  name
  status
  whenLabel
  place
  phaseTone
  phaseLabel
  peopleCount
  coverUrl
  dateDay
  dateMonth
  dateYear
  stats {
    label
    value
    hint
    progress
  }
  progress
  progressHint
  actions {
    label
    url
    target
    primary
  }
  mailReady
  postId
  pageState
  pageUrl
  pageTitle
  canCreatePage
  startsAt {
    ...FlxCrmWhen
  }
}

fragment FlxCrmGatheringDetail on FlxGathering {
  ...FlxCrmGatheringCard
  summary
  note
  address
  mapUrl
  deliveredCount
  sendCount
  reasons {
    label
    count
    percent
  }
  recentSends {
    ...FlxCrmGatheringSend
  }
}

fragment FlxCrmGatheringSend on FlxGatheringSend {
  eventId
  key
  overall
  overallLabel
  tone
  kind
  text
  at {
    ...FlxCrmWhen
  }
  sendAt {
    ...FlxCrmWhen
  }
  byName
  mediaId
  mediaUrl
  mediaIsImage
  thumbUrl
  channels {
    key
    label
    missing
    sent
    total
    failed
    skipped
    percent
    eta {
      ...FlxCrmWhen
    }
    campaignId
  }
  eta {
    ...FlxCrmWhen
  }
  delivered
  read
  replied
  optout
  failed
  reachedTotal
  canPause
  pending
}

fragment FlxCrmWhen on FlxDateTime {
  iso
  timestamp
  label
  relative
}`},fa={id:`268db0304bf6db81f3728f07c8605b0a705c957eaa78611a86154627b1d498eb`,name:`FlxCrmGatheringDelete`,kind:`mutation`,plugin:`flx-crm`,document:`mutation FlxCrmGatheringDelete($input: FlxGatheringDeleteInput!) {
  flxGatheringDelete(input: $input) {
    deleted
    errors {
      ...FlxCrmUserError
    }
  }
}

fragment FlxCrmUserError on FlxUserError {
  code
  message
  field
}`},pa={id:`f073d75944d71105ac142580bff23fa4d12907780a00acc5da8ca823edbe7a57`,name:`FlxCrmGatheringForm`,kind:`query`,plugin:`flx-crm`,document:`query FlxCrmGatheringForm($id: Int) {
  flxGatheringForm(id: $id) {
    databaseId
    name
    createPost
    postType
    afterHtml
    sections {
      key
      title
      html
      fields {
        key
        type
        label
        placeholder
        help
        required
        value
        options {
          value
          label
        }
      }
    }
  }
}`},ma={id:`d4c26d44e2fc853d533a38268b88d860a7c165d8fabfb856c4ca7a17743014e3`,name:`FlxCrmGatheringMessages`,kind:`query`,plugin:`flx-crm`,document:`query FlxCrmGatheringMessages($id: Int!) {
  flxGatheringMessages(id: $id) {
    databaseId
    mailReady
    canPause
    hasMedia
    timezone
    defaultSendAt {
      ...FlxCrmWhen
    }
    channels {
      key
      label
      ready
      infoCount
      marketingCount
    }
    variables {
      group
      key
      label
      off
    }
    samples {
      name
      values {
        key
        value
      }
    }
    sends {
      ...FlxCrmGatheringSend
    }
  }
}

fragment FlxCrmGatheringSend on FlxGatheringSend {
  eventId
  key
  overall
  overallLabel
  tone
  kind
  text
  at {
    ...FlxCrmWhen
  }
  sendAt {
    ...FlxCrmWhen
  }
  byName
  mediaId
  mediaUrl
  mediaIsImage
  thumbUrl
  channels {
    key
    label
    missing
    sent
    total
    failed
    skipped
    percent
    eta {
      ...FlxCrmWhen
    }
    campaignId
  }
  eta {
    ...FlxCrmWhen
  }
  delivered
  read
  replied
  optout
  failed
  reachedTotal
  canPause
  pending
}

fragment FlxCrmWhen on FlxDateTime {
  iso
  timestamp
  label
  relative
}`},ha={id:`532cd110867e395ef8d6e1716c5d2dd298edf13b19a1b9127de512bca7050ab8`,name:`FlxCrmGatheringPage`,kind:`mutation`,plugin:`flx-crm`,document:`mutation FlxCrmGatheringPage($input: FlxGatheringEnsurePageInput!) {
  flxGatheringEnsurePage(input: $input) {
    postId
    gathering {
      ...FlxCrmGatheringCard
    }
    errors {
      ...FlxCrmUserError
    }
  }
}

fragment FlxCrmGatheringCard on FlxGathering {
  databaseId
  name
  status
  whenLabel
  place
  phaseTone
  phaseLabel
  peopleCount
  coverUrl
  dateDay
  dateMonth
  dateYear
  stats {
    label
    value
    hint
    progress
  }
  progress
  progressHint
  actions {
    label
    url
    target
    primary
  }
  mailReady
  postId
  pageState
  pageUrl
  pageTitle
  canCreatePage
  startsAt {
    ...FlxCrmWhen
  }
}

fragment FlxCrmUserError on FlxUserError {
  code
  message
  field
}

fragment FlxCrmWhen on FlxDateTime {
  iso
  timestamp
  label
  relative
}`},ga={id:`2bd35d86a634e017ffadb50f1bbce3bca23d9c56b0e6f6b98db8110c82897753`,name:`FlxCrmGatheringPeople`,kind:`query`,plugin:`flx-crm`,document:`query FlxCrmGatheringPeople($id: Int!, $search: String, $first: Int = 40, $after: String) {
  flxGatheringPeople(id: $id, search: $search, first: $first, after: $after) {
    totalCount
    nodes {
      databaseId
      name
      email
      phone
      why
    }
    pageInfo {
      hasNextPage
      endCursor
    }
  }
}`},_a={id:`3fcfbb5a384fa5417f803dc29ea184ed4e429bc15ac8c86e952a65915cb112af`,name:`FlxCrmGatherings`,kind:`query`,plugin:`flx-crm`,document:`query FlxCrmGatherings($status: FlxGatheringStatus, $first: Int = 24, $after: String) {
  flxGatherings(status: $status) {
    openCount
    closedCount
    hasSite
    siteHtml
    mailReady
    events(status: $status, first: $first, after: $after) {
      totalCount
      nodes {
        ...FlxCrmGatheringCard
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
}

fragment FlxCrmGatheringCard on FlxGathering {
  databaseId
  name
  status
  whenLabel
  place
  phaseTone
  phaseLabel
  peopleCount
  coverUrl
  dateDay
  dateMonth
  dateYear
  stats {
    label
    value
    hint
    progress
  }
  progress
  progressHint
  actions {
    label
    url
    target
    primary
  }
  mailReady
  postId
  pageState
  pageUrl
  pageTitle
  canCreatePage
  startsAt {
    ...FlxCrmWhen
  }
}

fragment FlxCrmWhen on FlxDateTime {
  iso
  timestamp
  label
  relative
}`},va={id:`63695a284190988eeec38cef3e20784d3cf4c0b8c3bd581cc217fa792a80e8ab`,name:`FlxCrmGatheringSave`,kind:`mutation`,plugin:`flx-crm`,document:`mutation FlxCrmGatheringSave($input: FlxGatheringSaveInput!) {
  flxGatheringSave(input: $input) {
    gathering {
      ...FlxCrmGatheringDetail
    }
    errors {
      ...FlxCrmUserError
    }
  }
}

fragment FlxCrmGatheringCard on FlxGathering {
  databaseId
  name
  status
  whenLabel
  place
  phaseTone
  phaseLabel
  peopleCount
  coverUrl
  dateDay
  dateMonth
  dateYear
  stats {
    label
    value
    hint
    progress
  }
  progress
  progressHint
  actions {
    label
    url
    target
    primary
  }
  mailReady
  postId
  pageState
  pageUrl
  pageTitle
  canCreatePage
  startsAt {
    ...FlxCrmWhen
  }
}

fragment FlxCrmGatheringDetail on FlxGathering {
  ...FlxCrmGatheringCard
  summary
  note
  address
  mapUrl
  deliveredCount
  sendCount
  reasons {
    label
    count
    percent
  }
  recentSends {
    ...FlxCrmGatheringSend
  }
}

fragment FlxCrmGatheringSend on FlxGatheringSend {
  eventId
  key
  overall
  overallLabel
  tone
  kind
  text
  at {
    ...FlxCrmWhen
  }
  sendAt {
    ...FlxCrmWhen
  }
  byName
  mediaId
  mediaUrl
  mediaIsImage
  thumbUrl
  channels {
    key
    label
    missing
    sent
    total
    failed
    skipped
    percent
    eta {
      ...FlxCrmWhen
    }
    campaignId
  }
  eta {
    ...FlxCrmWhen
  }
  delivered
  read
  replied
  optout
  failed
  reachedTotal
  canPause
  pending
}

fragment FlxCrmUserError on FlxUserError {
  code
  message
  field
}

fragment FlxCrmWhen on FlxDateTime {
  iso
  timestamp
  label
  relative
}`},ya={id:`6ba18cf9b6ab920842421aaf10ca3bfeaed4c7cf9539909af554472cd3600b37`,name:`FlxCrmGatheringSend`,kind:`mutation`,plugin:`flx-crm`,document:`mutation FlxCrmGatheringSend($input: FlxGatheringMessageSendInput!) {
  flxGatheringMessageSend(input: $input) {
    send {
      ...FlxCrmGatheringSend
    }
    skipped {
      channel
      reason
    }
    errors {
      ...FlxCrmUserError
    }
  }
}

fragment FlxCrmGatheringSend on FlxGatheringSend {
  eventId
  key
  overall
  overallLabel
  tone
  kind
  text
  at {
    ...FlxCrmWhen
  }
  sendAt {
    ...FlxCrmWhen
  }
  byName
  mediaId
  mediaUrl
  mediaIsImage
  thumbUrl
  channels {
    key
    label
    missing
    sent
    total
    failed
    skipped
    percent
    eta {
      ...FlxCrmWhen
    }
    campaignId
  }
  eta {
    ...FlxCrmWhen
  }
  delivered
  read
  replied
  optout
  failed
  reachedTotal
  canPause
  pending
}

fragment FlxCrmUserError on FlxUserError {
  code
  message
  field
}

fragment FlxCrmWhen on FlxDateTime {
  iso
  timestamp
  label
  relative
}`},ba={id:`1228311aa883dbcc03990ef5e10dafea2e28af8a5851cdcf285cde962f3e7b45`,name:`FlxCrmGatheringSendControl`,kind:`mutation`,plugin:`flx-crm`,document:`mutation FlxCrmGatheringSendControl($input: FlxGatheringSendControlInput!) {
  flxGatheringSendControl(input: $input) {
    send {
      ...FlxCrmGatheringSend
    }
    errors {
      ...FlxCrmUserError
    }
  }
}

fragment FlxCrmGatheringSend on FlxGatheringSend {
  eventId
  key
  overall
  overallLabel
  tone
  kind
  text
  at {
    ...FlxCrmWhen
  }
  sendAt {
    ...FlxCrmWhen
  }
  byName
  mediaId
  mediaUrl
  mediaIsImage
  thumbUrl
  channels {
    key
    label
    missing
    sent
    total
    failed
    skipped
    percent
    eta {
      ...FlxCrmWhen
    }
    campaignId
  }
  eta {
    ...FlxCrmWhen
  }
  delivered
  read
  replied
  optout
  failed
  reachedTotal
  canPause
  pending
}

fragment FlxCrmUserError on FlxUserError {
  code
  message
  field
}

fragment FlxCrmWhen on FlxDateTime {
  iso
  timestamp
  label
  relative
}`},xa={id:`2e3559815b07e3f899b890324799b6c8f9a52a0e1a516127189274f559f1a7e3`,name:`FlxCrmGatheringSendView`,kind:`query`,plugin:`flx-crm`,document:`query FlxCrmGatheringSendView($id: Int!, $key: String!, $channel: String, $status: String, $first: Int = 40, $after: String) {
  flxGatheringSend(id: $id, key: $key) {
    ...FlxCrmGatheringSend
    recipients(channel: $channel, status: $status, first: $first, after: $after) {
      totalCount
      channel
      channels
      countSent
      countWaiting
      countFailed
      countOther
      nodes {
        name
        recipient
        status
        error
        sentAt {
          ...FlxCrmWhen
        }
        scheduledAt {
          ...FlxCrmWhen
        }
        delivered
        read
        replied
        optout
        hasEngagement
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
}

fragment FlxCrmGatheringSend on FlxGatheringSend {
  eventId
  key
  overall
  overallLabel
  tone
  kind
  text
  at {
    ...FlxCrmWhen
  }
  sendAt {
    ...FlxCrmWhen
  }
  byName
  mediaId
  mediaUrl
  mediaIsImage
  thumbUrl
  channels {
    key
    label
    missing
    sent
    total
    failed
    skipped
    percent
    eta {
      ...FlxCrmWhen
    }
    campaignId
  }
  eta {
    ...FlxCrmWhen
  }
  delivered
  read
  replied
  optout
  failed
  reachedTotal
  canPause
  pending
}

fragment FlxCrmWhen on FlxDateTime {
  iso
  timestamp
  label
  relative
}`},Sa={id:`720a586cdcb486eec80d9baaf15de9bf121f86dad377773723b014d524effb35`,name:`FlxCrmGatheringStatus`,kind:`mutation`,plugin:`flx-crm`,document:`mutation FlxCrmGatheringStatus($input: FlxGatheringSetStatusInput!) {
  flxGatheringSetStatus(input: $input) {
    gathering {
      ...FlxCrmGatheringCard
    }
    errors {
      ...FlxCrmUserError
    }
  }
}

fragment FlxCrmGatheringCard on FlxGathering {
  databaseId
  name
  status
  whenLabel
  place
  phaseTone
  phaseLabel
  peopleCount
  coverUrl
  dateDay
  dateMonth
  dateYear
  stats {
    label
    value
    hint
    progress
  }
  progress
  progressHint
  actions {
    label
    url
    target
    primary
  }
  mailReady
  postId
  pageState
  pageUrl
  pageTitle
  canCreatePage
  startsAt {
    ...FlxCrmWhen
  }
}

fragment FlxCrmUserError on FlxUserError {
  code
  message
  field
}

fragment FlxCrmWhen on FlxDateTime {
  iso
  timestamp
  label
  relative
}`},Ca={id:`e4410099ca450172284928b787d6653e3a20bb9fea759f3405dcc65b4b2d60fc`,name:`FlxCrmJourneyDelete`,kind:`mutation`,plugin:`flx-crm`,document:`mutation FlxCrmJourneyDelete($input: FlxJourneyDeleteInput!) {
  flxJourneyDelete(input: $input) {
    deletedId
    errors {
      ...FlxCrmUserError
    }
  }
}

fragment FlxCrmUserError on FlxUserError {
  code
  message
  field
}`},wa={id:`81f33cb7df2b01fe473af742d3664bc98d855fff2d8d6c6bd10bf813b3126a00`,name:`FlxCrmJourneyFromTemplate`,kind:`mutation`,plugin:`flx-crm`,document:`mutation FlxCrmJourneyFromTemplate($input: FlxJourneyFromTemplateInput!) {
  flxJourneyFromTemplate(input: $input) {
    journey {
      ...FlxCrmJourneyRow
    }
    errors {
      ...FlxCrmUserError
    }
  }
}

fragment FlxCrmJourneyRow on FlxJourney {
  databaseId
  name
  status
  description
  triggerType
  triggerValue
  steps {
    type
    days
    hours
    subject
    text
    condition
    value
    tag
  }
  opts {
    goal
    reenterDays
    quietFrom
    quietTo
    capWeek
  }
  stats {
    entered
    finished
    goal
    sent
    skipped
    active
  }
}

fragment FlxCrmUserError on FlxUserError {
  code
  message
  field
}`},Ta={id:`1d65e68f34e737d57ba69b8f75f693f31df5df46147478680767d4a886eba9a4`,name:`FlxCrmJourneys`,kind:`query`,plugin:`flx-crm`,document:`query FlxCrmJourneys {
  flxJourneys {
    ...FlxCrmJourneyRow
  }
  flxJourneyConfig {
    triggers {
      key
      label
    }
    stepTypes {
      key
      label
    }
    conditions {
      key
      label
    }
    statuses {
      key
      label
    }
    goals {
      key
      label
    }
    templates {
      key
      label
    }
    defaults {
      goal
      reenterDays
      quietFrom
      quietTo
      capWeek
    }
    triggerValues {
      trigger
      values {
        value
        label
      }
    }
    mailActive
  }
}

fragment FlxCrmJourneyRow on FlxJourney {
  databaseId
  name
  status
  description
  triggerType
  triggerValue
  steps {
    type
    days
    hours
    subject
    text
    condition
    value
    tag
  }
  opts {
    goal
    reenterDays
    quietFrom
    quietTo
    capWeek
  }
  stats {
    entered
    finished
    goal
    sent
    skipped
    active
  }
}`},Ea={id:`bb7940aae0aa4487e6596f7310dfe9d6c66cd05f801d9d2571a2fbd024003e89`,name:`FlxCrmJourneySave`,kind:`mutation`,plugin:`flx-crm`,document:`mutation FlxCrmJourneySave($input: FlxJourneySaveInput!) {
  flxJourneySave(input: $input) {
    journey {
      ...FlxCrmJourneyRow
    }
    errors {
      ...FlxCrmUserError
    }
  }
}

fragment FlxCrmJourneyRow on FlxJourney {
  databaseId
  name
  status
  description
  triggerType
  triggerValue
  steps {
    type
    days
    hours
    subject
    text
    condition
    value
    tag
  }
  opts {
    goal
    reenterDays
    quietFrom
    quietTo
    capWeek
  }
  stats {
    entered
    finished
    goal
    sent
    skipped
    active
  }
}

fragment FlxCrmUserError on FlxUserError {
  code
  message
  field
}`},Da={id:`271eb15db3d24fbf7acc5848820ed761c6fdcece95a02526b41ff2a7316997a2`,name:`FlxCrmJourneySetStatus`,kind:`mutation`,plugin:`flx-crm`,document:`mutation FlxCrmJourneySetStatus($input: FlxJourneySetStatusInput!) {
  flxJourneySetStatus(input: $input) {
    journey {
      ...FlxCrmJourneyRow
    }
    errors {
      ...FlxCrmUserError
    }
  }
}

fragment FlxCrmJourneyRow on FlxJourney {
  databaseId
  name
  status
  description
  triggerType
  triggerValue
  steps {
    type
    days
    hours
    subject
    text
    condition
    value
    tag
  }
  opts {
    goal
    reenterDays
    quietFrom
    quietTo
    capWeek
  }
  stats {
    entered
    finished
    goal
    sent
    skipped
    active
  }
}

fragment FlxCrmUserError on FlxUserError {
  code
  message
  field
}`},Oa={id:`a78b2957f6830083986d4757b1e4ade31b49794c3cd9684562de0d2c70bdea9f`,name:`FlxCrmOverview`,kind:`query`,plugin:`flx-crm`,document:`query FlxCrmOverview {
  flxCrmOverview {
    total
    new30
    newPrev
    active
    risk
    ltv {
      ...FlxCrmMoney
    }
    paying
    repeat
    currency
    activeDays
    riskThreshold
    scoredAt {
      ...FlxCrmWhen
    }
    syncedAt {
      ...FlxCrmWhen
    }
    needsSync
    syncSources
    roles {
      key
      label
      color
      count
    }
    segments {
      key
      label
      hint
      tone
      count
      value {
        ...FlxCrmMoney
      }
    }
    sources {
      key
      label
      count
    }
  }
  flxCrmRecentEvents(limit: 8) {
    ...FlxCrmEvent
  }
  atRisk: flxContacts(
    first: 6
    filter: { atRisk: true }
    orderBy: LTV
    order: DESC
  ) {
    nodes {
      ...FlxCrmContactRow
    }
  }
}

fragment FlxCrmContactRow on FlxContact {
  id
  databaseId
  name
  email
  phone {
    e164
    display
  }
  avatar
  company
  city
  roles
  donations
  orders
  segment
  segmentLabel
  ltv {
    ...FlxCrmMoney
  }
  churn
  atRisk
  status
  lastActivityAt {
    ...FlxCrmWhen
  }
  lastPaidAt {
    ...FlxCrmWhen
  }
  createdAt {
    ...FlxCrmWhen
  }
  consent {
    email
    sms
    whatsapp
    ads
  }
  tags {
    ...FlxCrmTag
  }
}

fragment FlxCrmEvent on FlxContactEvent {
  databaseId
  contactId
  contactName
  type
  typeLabel
  icon
  source
  title
  body
  amount {
    ...FlxCrmMoney
  }
  paid
  status
  url
  userName
  at {
    ...FlxCrmWhen
  }
  answers {
    question
    answer
  }
  deletable
}

fragment FlxCrmMoney on FlxMoney {
  amount
  currency
  formatted
}

fragment FlxCrmTag on FlxTag {
  databaseId
  name
  color
  count
}

fragment FlxCrmWhen on FlxDateTime {
  iso
  timestamp
  label
  relative
}`},ka={id:`e0edd7dec5bacd4fa0efa1061b492dfd4514405725805c3d2dad8e334f1fa625`,name:`FlxCrmScoreRun`,kind:`mutation`,plugin:`flx-crm`,document:`mutation FlxCrmScoreRun($input: FlxCrmScoreRunInput!) {
  flxCrmScoreRun(input: $input) {
    result {
      scored
      changed
      done
      total
    }
    errors {
      ...FlxCrmUserError
    }
  }
}

fragment FlxCrmUserError on FlxUserError {
  code
  message
  field
}`},Aa={id:`2f13b0c4d23cfcf18bb040c35a545c3899b8be9c777bef71b9a3a1889584e38c`,name:`FlxCrmSegmentDelete`,kind:`mutation`,plugin:`flx-crm`,document:`mutation FlxCrmSegmentDelete($input: FlxSegmentDeleteInput!) {
  flxSegmentDelete(input: $input) {
    deletedId
    errors {
      ...FlxCrmUserError
    }
  }
}

fragment FlxCrmUserError on FlxUserError {
  code
  message
  field
}`},ja={id:`acc491cf70a4b00af7fce340efd2fd26dc087fe84690b01a364966abf7dea880`,name:`FlxCrmSegmentEditor`,kind:`query`,plugin:`flx-crm`,document:`query FlxCrmSegmentEditor {
  flxSegmentEditor {
    fields {
      key
      label
      type
      ops
    }
    ops {
      key
      label
    }
    options {
      type
      values {
        value
        label
      }
    }
  }
}`},Ma={id:`564b5e761395c08e8045dbc65f96f00b7f4fa14bc2dcfa48e28a0beff5edd00e`,name:`FlxCrmSegmentPreview`,kind:`query`,plugin:`flx-crm`,document:`query FlxCrmSegmentPreview($match: FlxSegmentMatch, $rules: [FlxSegmentRuleInput!]!) {
  flxSegmentPreview(match: $match, rules: $rules) {
    count
    summary
    sample {
      databaseId
      name
    }
  }
}`},Na={id:`6035e1dbb5301cebeb87fa3481cf44003f54cdd356668d7d22ff87b96ec87866`,name:`FlxCrmSegmentSave`,kind:`mutation`,plugin:`flx-crm`,document:`mutation FlxCrmSegmentSave($input: FlxSegmentSaveInput!) {
  flxSegmentSave(input: $input) {
    segment {
      ...FlxCrmSegmentRow
    }
    errors {
      ...FlxCrmUserError
    }
  }
}

fragment FlxCrmSegmentRow on FlxSegment {
  databaseId
  name
  description
  count
  summary
  match
  rules {
    field
    op
    value
  }
}

fragment FlxCrmUserError on FlxUserError {
  code
  message
  field
}`},Pa={id:`730793d810c78120c3301ae0e54866c750e25286609977ade16e1a92dbd9dc88`,name:`FlxCrmSettings`,kind:`query`,plugin:`flx-crm`,document:`query FlxCrmSettings {
  flxCrmSettings {
    aiTools
    aiWrite
    aiDestructive
    riskThreshold
    activeDays
    baseCurrency
    currency
    sources {
      key
      label
      description
      installed
      enabled
      hasRole
      role
    }
    roles {
      key
      label
      color
      builtin
    }
    syncedAt {
      ...FlxCrmWhen
    }
    scoredAt {
      ...FlxCrmWhen
    }
  }
  flxCrmAi {
    aiInstalled
    mcpInstalled
    mcpEnabled
    mcpUrl
    mcpAdminUrl
    toolsOn
    tools {
      name
      title
      kind
      kindLabel
      enabled
    }
  }
  flxCrmAiLog(limit: 15) {
    at {
      ...FlxCrmWhen
    }
    who
    channel
    channelLabel
    action
    target
    ok
    error
  }
}

fragment FlxCrmWhen on FlxDateTime {
  iso
  timestamp
  label
  relative
}`},Fa={id:`d914fda60894abed066f984e70a5e99c6c0f6611b5b89566ff71cd0c4fb0366f`,name:`FlxCrmSettingsSave`,kind:`mutation`,plugin:`flx-crm`,document:`mutation FlxCrmSettingsSave($input: FlxCrmSettingsSaveInput!) {
  flxCrmSettingsSave(input: $input) {
    settings {
      aiTools
      aiWrite
      aiDestructive
      riskThreshold
      activeDays
      baseCurrency
      currency
      sources {
        key
        label
        description
        installed
        enabled
        hasRole
        role
      }
      roles {
        key
        label
        color
        builtin
      }
      syncedAt {
        ...FlxCrmWhen
      }
      scoredAt {
        ...FlxCrmWhen
      }
    }
    errors {
      ...FlxCrmUserError
    }
  }
}

fragment FlxCrmUserError on FlxUserError {
  code
  message
  field
}

fragment FlxCrmWhen on FlxDateTime {
  iso
  timestamp
  label
  relative
}`},Ia={id:`b97ca924ac50be48bbf29dc19c70755b0f3a931c78ae37ae905e08b0aee2b073`,name:`FlxCrmShell`,kind:`query`,plugin:`flx-crm`,document:`query FlxCrmShell {
  flxCrmMeta {
    timezone
    roles {
      key
      label
      color
      builtin
      hidden
    }
    rfm {
      key
      label
      hint
      tone
    }
    eventTypes {
      key
      label
      icon
      manual
    }
    sources {
      key
      label
    }
    consents {
      key
      label
    }
    timelineFilters {
      key
      label
    }
    currency
    canWrite
    hasPackageSections
    owners {
      databaseId
      name
    }
  }
  flxTags {
    ...FlxCrmTag
  }
  flxSegments {
    ...FlxCrmSegmentRow
  }
}

fragment FlxCrmSegmentRow on FlxSegment {
  databaseId
  name
  description
  count
  summary
  match
  rules {
    field
    op
    value
  }
}

fragment FlxCrmTag on FlxTag {
  databaseId
  name
  color
  count
}`},La={id:`91833bc806371dcec389dec7ee846bdc3806edd84b27da2b516ee064b794c6a5`,name:`FlxCrmSyncStep`,kind:`mutation`,plugin:`flx-crm`,document:`mutation FlxCrmSyncStep($input: FlxCrmSyncStepInput!) {
  flxCrmSyncStep(input: $input) {
    result {
      step
      label
      scanned
      total
      next
      page
      finished
    }
    errors {
      ...FlxCrmUserError
    }
  }
}

fragment FlxCrmUserError on FlxUserError {
  code
  message
  field
}`},Ra={id:`803c73840e66e14fc6312eb733e95eb00bb1261c0fcdcaa93508c07d05751c35`,name:`FlxCrmTagAdd`,kind:`mutation`,plugin:`flx-crm`,document:`mutation FlxCrmTagAdd($input: FlxContactTagAddInput!) {
  flxContactTagAdd(input: $input) {
    tag {
      ...FlxCrmTag
    }
    contact {
      id
      tags {
        ...FlxCrmTag
      }
    }
    errors {
      ...FlxCrmUserError
    }
  }
}

fragment FlxCrmTag on FlxTag {
  databaseId
  name
  color
  count
}

fragment FlxCrmUserError on FlxUserError {
  code
  message
  field
}`},za={id:`68836030d68ed1f45df0595812ec3fbbf361855944537c066a08b8ea641057fa`,name:`FlxCrmTagRemove`,kind:`mutation`,plugin:`flx-crm`,document:`mutation FlxCrmTagRemove($input: FlxContactTagRemoveInput!) {
  flxContactTagRemove(input: $input) {
    contact {
      id
      tags {
        ...FlxCrmTag
      }
    }
    errors {
      ...FlxCrmUserError
    }
  }
}

fragment FlxCrmTag on FlxTag {
  databaseId
  name
  color
  count
}

fragment FlxCrmUserError on FlxUserError {
  code
  message
  field
}`},Ba={id:`f439ebbf646df143cd836fa409a680df2e76d00604a89b92cc3b28e24208006b`,name:`FlxCrmTimeline`,kind:`query`,plugin:`flx-crm`,document:`query FlxCrmTimeline($id: ID!, $filter: String, $first: Int = 20, $after: String) {
  flxContact(id: $id) {
    id
    timeline(filter: $filter, first: $first, after: $after) {
      nodes {
        ...FlxCrmEvent
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
}

fragment FlxCrmEvent on FlxContactEvent {
  databaseId
  contactId
  contactName
  type
  typeLabel
  icon
  source
  title
  body
  amount {
    ...FlxCrmMoney
  }
  paid
  status
  url
  userName
  at {
    ...FlxCrmWhen
  }
  answers {
    question
    answer
  }
  deletable
}

fragment FlxCrmMoney on FlxMoney {
  amount
  currency
  formatted
}

fragment FlxCrmWhen on FlxDateTime {
  iso
  timestamp
  label
  relative
}`},Va={id:`7ac24fd3ec0c949c50bbbe7f9d125fe120582bb3b5e7672b11d7a34bd7ce8c5d`,name:`FlxDonateAdd`,kind:`query`,plugin:`flx-donate`,document:`query FlxDonateAdd($donorId: Int!) {
  flxDonationAddForm(donorId: $donorId) {
    request
    types {
      databaseId
      title
      currency
      free
      proxy
      cert
      options {
        key
        label
        price
        per
        unitOne
        unitMany
      }
    }
    methods {
      value
      label
    }
    accounts {
      value
      label
    }
    referrals {
      value
      label
    }
    currencies {
      value
      label
    }
    currency
    proxyVersion
    now
    donor {
      name
      phone
      email
      consentKvkk
      consentEmail
      consentSms
    }
    listUrl
    listLabel
  }
}`},Ha={id:`56c9a83c490473c6f82c669f2d8f37a66c89ba2a647a52c7882e79d08f6e1483`,name:`FlxDonateDashboard`,kind:`query`,plugin:`flx-donate`,document:`query FlxDonateDashboard($range: FlxDonationRange, $from: String, $to: String) {
  flxDonationDashboard(range: $range, from: $from, to: $to) {
    from
    to
    fromLabel
    toLabel
    currency
    symbol
    hasAny
    allDonors
    now {
      total
      gifts
      donors
      newDonors
      average
    }
    prev {
      total
      gifts
      donors
      newDonors
      average
    }
    mrr
    activeSubscriptions
    pastDueSubscriptions
    series {
      day
      label
      oneTime
      recurring
      gifts
    }
    oneTime {
      amount
      gifts
    }
    recurring {
      amount
      gifts
    }
    byType {
      id
      label
      amount
      gifts
    }
    byForm {
      id
      label
      amount
      gifts
    }
    topDonors {
      id
      name
      contact
      amount
      gifts
      url
    }
    canList
    csvUrl
    listUrl
    donorsUrl
    importUrl
    ownOnly
  }
}`},Ua={id:`4663e349ef7f08b325c1c062fb87778f3cc8676adbb26f4173a8744b95114644`,name:`FlxDonateDetail`,kind:`query`,plugin:`flx-donate`,document:`query FlxDonateDetail($id: Int!) {
  flxDonationDetail(id: $id) {
    databaseId
    title
    date
    statusLabel
    tone
    kind
    kindLabel
    multi
    trashed
    receiptUrl
    listUrl
    hero {
      ...FlxDonationFactFields
    }
    approval {
      title
      hint
      canAct
      notifyTo
      receipts {
        url
        kind
        name
        meta
        warn
      }
    }
    lines {
      hint
      rows {
        image
        name
        url
        current
        statusLabel
        tone
        unit
        qty
        total
        unitLabel
        qtyLabel
        totalLabel
        bits {
          ...FlxDonationFactFields
        }
        share {
          code
          url
          statusLabel
          tone
          place
        }
      }
      totals {
        lines {
          label
          value
          look
        }
        paid {
          label
          value
          look
        }
        via
      }
      names {
        itemId
        label
        value
      }
    }
    payment {
      title
      kindLabel
      recurring
      statusLabel
      tone
      note
      canCertificates
      proxyMissing
      canProxy
      facts {
        ...FlxDonationFactFields
      }
      certificates {
        label
        url
        revoked
      }
      menu {
        orderLabel
        orderUrl
        refund {
          label
          help
          field
          max
          auto
        }
      }
    }
    contacts {
      name
      phone
      phoneUrl
      email
    }
    receipts {
      name
      url
      meta
    }
    history {
      date
      text
      user
    }
    donor {
      name
      initial
      contact
      paid
      total
      waiting
      cardUrl
      chatUrl
    }
    referral {
      hint
      current
      canEdit
      person {
        name
        initial
        contact
      }
      choices {
        value
        label
      }
    }
    manage {
      multi
      statusConfirm
      trashed
      trashConfirm
      canDelete
      statuses {
        value
        label
      }
    }
    notes {
      items {
        id
        html
        meta
        customer
        system
      }
    }
    islands {
      id
      title
      col
    }
    layout {
      main
      side
      closed
    }
  }
}

fragment FlxDonationFactFields on FlxDonationFact {
  label
  text
  url
  look
  tone
  hint
}`},Wa={id:`ffed56ce9e839e1f92280516d88755dbbcf9bfc6174febd11901f0928feb64e5`,name:`FlxDonateDonations`,kind:`query`,plugin:`flx-donate`,document:`query FlxDonateDonations($first: Int, $after: String, $filter: FlxDonationListFilter) {
  flxDonationList(first: $first, after: $after, filter: $filter) {
    totalCount
    pageInfo {
      hasNextPage
      hasPreviousPage
    }
    nodes {
      databaseId
      donorId
      donorName
      contact
      amountLabel
      kind
      statusLabel
      tone
      date {
        label
        short
      }
      where
      lines
      referral
      referralFromDonor
      code
      url
    }
  }
  flxDonationListInfo(filter: $filter) {
    sumLabel
    trashCount
    statuses {
      value
      label
    }
    donationTypes {
      value
      label
    }
    forms {
      value
      label
    }
    referrals {
      value
      label
    }
    awaiting {
      databaseId
      donorName
      what
      date {
        relative
      }
      amountLabel
      url
    }
    ownOnly
    canManage
    canDeletePermanently
    canAdd
    csvUrl
    addUrl
  }
}`},Ga={id:`3c91ad1e859bd95767077b59eb0e5d7f22a4099f7e60b10158e0c5841d5519bd`,name:`FlxDonateDonor`,kind:`query`,plugin:`flx-donate`,document:`query FlxDonateDonor($id: Int!) {
  flxDonor(id: $id) {
    databaseId
    name
    initial
    email
    phone
    phoneLabel
    sinceLabel
    totalLabel
    giftCount
    averageLabel
    lastGiftLabel
    ownOnly
    gifts {
      databaseId
      donorId
      donorName
      contact
      amountLabel
      kind
      statusLabel
      tone
      date {
        label
        short
      }
      where
      lines
      referral
      referralFromDonor
      code
      url
    }
    giftsTotal
    giftsUrl
    subscriptions {
      databaseId
      donorId
      donorName
      donorUrl
      reference
      amountLabel
      intervalLabel
      status
      statusLabel
      tone
      note
      startedLabel
      nextLabel
      gifts
      giftsUrl
      canCancel
    }
    certificatesOn
    certificates {
      number
      dateLabel
      url
    }
    moreCertificates
    consentKvkk
    consentEmail
    consentSms
    note
    canEdit
    canAdd
    addUrl
    listUrl
  }
}`},Ka={id:`8e67ff7e700b4bc41c6bb8eb53db1f4dd74232c2af872b47874892f64a681c02`,name:`FlxDonateDonors`,kind:`query`,plugin:`flx-donate`,document:`query FlxDonateDonors($first: Int, $after: String, $filter: FlxDonorListFilter) {
  flxDonorList(first: $first, after: $after, filter: $filter) {
    totalCount
    pageInfo {
      hasNextPage
      hasPreviousPage
    }
    nodes {
      databaseId
      name
      email
      phone
      totalLabel
      gifts
      lastGift {
        day
      }
      recurring
      url
    }
  }
  flxDonorListInfo {
    ownOnly
  }
}`},qa={id:`a4a8fa2668b1da0ae6f0815f070e865a37ff8ec8265f9ed9adc476dad0a9a040`,name:`FlxDonateImport`,kind:`query`,plugin:`flx-donate`,document:`query FlxDonateImport($id: String!) {
  flxDonationImport(id: $id) {
    id
    state
    file
    uploadUrl
    uploadNonce
    earlier {
      id
      file
      state
      sub
    }
    preview {
      stats {
        label
        value
        accent
      }
      summary {
        label
        value
        accent
      }
      byRef {
        name
        rows
        units
        amount
      }
      confirm
      ready
      runLabel
      fields {
        value
        label
      }
      columns {
        col
        header
        field
        example
      }
      types {
        value
        label
      }
      options {
        type
        paid
        keepDate
        nodate
        nodateDay
      }
      matches {
        group
        title
        choices {
          value
          label
        }
        rows {
          key
          raw
          count
          to
        }
      }
      rows {
        n
        who
        sub
        date
        dated
        type
        quantity
        amount
        status
        checks {
          label
          tone
        }
      }
      more
    }
    run {
      done
      pos
      total
      percent
      progress
      kpis {
        label
        value
        accent
      }
      errors {
        n
        name
        msg
      }
      nextUrl
      nextLabel
    }
  }
}`},Ja={id:`87541aa5ce6b9300bb97db52b14d1f3b304c665810188a739d52e304e7f3de30`,name:`FlxDonatePartner`,kind:`query`,plugin:`flx-donate`,document:`query FlxDonatePartner($id: Int!) {
  flxDonationPartner(id: $id) {
    databaseId
    lead
    accounting
    people {
      value
      label
    }
    members {
      databaseId
      name
      login
      roles
      email
      phone
      whatsapp
      ibanEnd
      lead
      accounting
      url
    }
    stats {
      label
      value
    }
    staff {
      value
      label
    }
    usersUrl
    name
    pkey
    group
    isService
    isSource
    typeIds
    contactName
    phone
    email
    currency
    active
    note
    canManage
    partnerLabel
    currencies
    types {
      value
      label
    }
    typeOptions {
      value
      label
    }
    today
    payments {
      databaseId
      date
      direction
      amount
      note
    }
    agreements {
      databaseId
      side
      rule
      type
      option
      price
      validFrom
      active
      note
    }
  }
}`},Ya={id:`f3b6ed2cefc46ebfdac77d615581f184a43bd98354d0b2883d00b55b8e54dacf`,name:`FlxDonatePartners`,kind:`query`,plugin:`flx-donate`,document:`query FlxDonatePartners {
  flxDonationPartners {
    canManage
    partnerLabel
    items {
      databaseId
      name
      group
      roles
      types
      agreement
      contact
      active
      isService
      isSource
      people
      lead
      accounting
    }
  }
}`},Xa={id:`9ff18281968ae1a9664570e2e732412254631d0e50360d592c61cc316a92f86b`,name:`FlxDonatePartnerSettlement`,kind:`query`,plugin:`flx-donate`,document:`query FlxDonatePartnerSettlement($kind: String!, $period: String!, $partnerId: Int!) {
  flxDonationPartnerSettlement(
    kind: $kind
    period: $period
    partnerId: $partnerId
  ) {
    kind
    period
    from
    to
    partnerLabel
    months {
      key
      label
      count
      sum
    }
    partners {
      value
      label
    }
    rows {
      partnerId
      name
      note
      uncosted
      count
      sum
      moved
      open
    }
    detail {
      name
      canReprice
      items {
        date
        code
        trackUrl
        beneficiary
        option
        status
        tone
        price
      }
    }
    csvUrl
  }
}`},Za={id:`f701b92192e60e93ab01fa2d95bef39554a16758634e54bd711f0c6605d47b63`,name:`FlxDonateReport`,kind:`query`,plugin:`flx-donate`,document:`query FlxDonateReport($id: String!, $period: String!, $from: String!, $to: String!) {
  flxDonationReport(id: $id, period: $period, from: $from, to: $to) {
    reports {
      value
      label
    }
    canManage
    periods {
      value
      label
    }
    id
    title
    description
    edited
    builtin
    period
    from
    to
    csvUrl
    kpis {
      label
      value
      sub
    }
    columns {
      label
      num
    }
    rows {
      cells
      bar
    }
    note
  }
}`},Qa={id:`65277b2c6418c1f4bff19e355dc22191b989e42e76844a30e9eebe61ce283446`,name:`FlxDonateReportSource`,kind:`query`,plugin:`flx-donate`,document:`query FlxDonateReportSource($id: String!) {
  flxDonationReportSource(id: $id) {
    id
    title
    json
    edited
    builtin
    help {
      source
      label
      group
      metrics
    }
    periods
  }
}`},$a={id:`82322f39e995363f28bfbc9e9158ae8c59057ccbd414538bdc1c440d1b7d6c22`,name:`FlxDonateSettings`,kind:`query`,plugin:`flx-donate`,document:`query FlxDonateSettings {
  flxDonationSettings {
    tabs {
      id
      label
      island
      url
    }
    currency
    currencies {
      value
      label
    }
    donationForms
    formIds
    forms {
      value
      label
    }
    moduleTrack
    moduleReports
    moduleKurban
    orgName
    orgPlaceholder
    logoId
    logoUrl
    primaryColor
    colorHolder
    receiptText
    footerText
    brandName
    brandLogo
    brandPrimary
    brandDark
    categories {
      key
      label
      used
    }
    earlyDays
    closeDays
    consentLock
    labels {
      key
      label
      value
      placeholder
      max
    }
    kurban
    proxyText
    proxyVersions
    tabsJson
    tabsInUse {
      id
      title
      donation
      fields
      builtin
    }
    fieldTypes
    tabsExample
    importReady
    importLast
  }
}`},eo={id:`b15628175af3560beb6d8f423b969f7f1db0205a927b5bd96f36ba263fb8ee1b`,name:`FlxDonateSubscriptions`,kind:`query`,plugin:`flx-donate`,document:`query FlxDonateSubscriptions($first: Int, $after: String, $filter: FlxSubscriptionListFilter) {
  flxSubscriptionList(first: $first, after: $after, filter: $filter) {
    totalCount
    pageInfo {
      hasNextPage
      hasPreviousPage
    }
    nodes {
      ...FlxSubscriptionFields
    }
  }
  flxSubscriptionTotals {
    mrrLabel
    active
    pastDue
    canceled
  }
}

fragment FlxSubscriptionFields on FlxSubscriptionItem {
  databaseId
  donorId
  donorName
  donorUrl
  reference
  amountLabel
  intervalLabel
  status
  statusLabel
  tone
  note
  startedLabel
  nextLabel
  gifts
  giftsUrl
  canCancel
}`},to={id:`d132179375dfe80538379d16145a1d05f5b8b01d31b94dc0d17a6344afc467fe`,name:`FlxDonateTrack`,kind:`query`,plugin:`flx-donate`,document:`query FlxDonateTrack($filter: FlxDonationTrackFilter, $page: Int) {
  flxDonationTrack(filter: $filter, page: $page) {
    title
    partnerLabel
    filesLabel
    canEdit
    actions {
      label
      url
      primary
    }
    tabs {
      value
      label
      count
    }
    types {
      value
      label
    }
    places {
      value
      label
    }
    steps {
      value
      label
    }
    columns
    items {
      databaseId
      code
      option
      beneficiary
      phone
      donationId
      donationUrl
      donor
      pay {
        label
        tone
      }
      target {
        date
        state
        label
      }
      place
      status
      tone
      files
      cells
    }
    total
    totalLabel
    page
    perPage
  }
}`},no={id:`a69c535d7875f94383a93519659bc25f0e725179d14b75c0ef8881f66ad80f65`,name:`FlxDonateTrackBoard`,kind:`query`,plugin:`flx-donate`,document:`query FlxDonateTrackBoard($filter: FlxDonationTrackBoardFilter, $expand: [String!]) {
  flxDonationTrackBoard(filter: $filter, expand: $expand) {
    title
    partnerLabel
    filesLabel
    canEdit
    canPay
    consentLock
    canSend
    myPhone
    closeDays
    now
    types {
      value
      label
    }
    places {
      value
      label
    }
    prices {
      place
      typeId
      price
      currency
      text
    }
    currencies
    years {
      value
      label
    }
    steps {
      value
      label
    }
    columns {
      key
      label
      count
      note
      noteTone
      more
      items {
        databaseId
        code
        column
        status
        option
        beneficiary
        donor
        donationId
        amount
        pay {
          label
          tone
        }
        place
        typeId
        cost
        target {
          date
          state
          label
        }
        late
        since
        files
        filesSent
        media {
          att
          key
          url
          downloadUrl
          kind
          name
        }
        consentMissing
        url
      }
    }
  }
}`},ro={id:`24bbc8e4e5529726b4a97fb95cce43444063c6f961bd3fa5ba6582dd1f629f51`,name:`FlxDonateTrackItem`,kind:`query`,plugin:`flx-donate`,document:`query FlxDonateTrackItem($id: Int!) {
  flxDonationTrackItem(id: $id) {
    databaseId
    code
    title
    subtitle
    listTitle
    partnerLabel
    filesLabel
    itemLabel
    assignLabel
    status
    statusKey
    tone
    canceled
    late
    canEdit
    canAssign
    flow {
      label
      state
      date
    }
    details {
      label
      html
    }
    beneficiary
    phone
    targetDate
    donationStatus
    donationTone
    payment {
      label
      html
    }
    unpaid
    places {
      value
      label
    }
    actions {
      step
      label
      tone
      confirm
    }
    files {
      att
      key
      url
      downloadUrl
      kind
      name
      meta
      sent
    }
    docs {
      att
      key
      url
      downloadUrl
      kind
      name
      meta
      sent
    }
    myPhone
    filesHint
    canSend
    sendHint
    ownerPhone
    uploadUrl
    uploadNonce
    islands
    history {
      date
      event
      label
      more
      note
      user
    }
  }
}`},io={id:`963d911a8ba570c9a1ca49a1cf56415caec05e4363c44a7aee7f2e69c6fff2d6`,name:`FlxDonateTypeForm`,kind:`query`,plugin:`flx-donate`,document:`query FlxDonateTypeForm($id: Int!) {
  flxDonationTypeForm(id: $id) {
    databaseId
    title
    slug
    category
    currency
    description
    subtitle
    icon
    imageId
    imageUrl
    options {
      key
      label
      price
      unit
      unitsPer
      badge
      active
      prices {
        currency
        amount
      }
      ext {
        key
        value
      }
    }
    optionFields {
      key
      label
      choices {
        value
        label
      }
    }
    ext {
      key
      value
    }
    allowFree
    minAmount
    minByCurrency {
      currency
      amount
    }
    allowQuantity
    maxQuantity
    allowRecurring
    formIds
    lockPreselect
    trackOn
    trackItems
    fileCompletes
    trackLabels {
      key
      label
      value
      placeholder
    }
    kurbanOn
    requiresProxy
    intention
    grouping
    status
    startDate
    endDate
    goal
    shortcode
    hasGifts
    categories {
      value
      label
    }
    categoriesUrl
    currencies {
      value
      label
    }
    extraCurrencies
    currencySymbols {
      key
      value
    }
    icons {
      value
      label
    }
    units {
      value
      label
    }
    badges {
      value
      label
    }
    intentions {
      value
      label
    }
    forms {
      databaseId
      title
      others
    }
    listUrl
    islands {
      id
      title
      col
    }
  }
}`},ao={id:`0be1c82be2ed62525918b88f805f7ec5e3d097a632a00e4c6f6d9bfb413985c9`,name:`FlxDonateTypes`,kind:`query`,plugin:`flx-donate`,document:`query FlxDonateTypes($archived: Boolean) {
  flxDonationTypeAdminList(archived: $archived) {
    canManage
    newUrl
    samples {
      value
      label
    }
    items {
      databaseId
      title
      stateLabel
      tone
      category
      shortcode
      prices
      priceChips {
        labels
        amount
        muted
      }
      imageUrl
      openEnded
      flags
      hasGoal
      percent
      progress
      donors
      dates
      forms
      status
      listUrl
      editUrl
    }
  }
}`},oo={id:`1610970380610d0f4bc525d3cfbbc753055b0656d76162ad75012fbbe4489e2c`,name:`FlxDonationAdd`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxDonationAdd($input: FlxDonationAddInput!) {
  flxDonationAdd(input: $input) {
    message
    databaseId
    url
    errors {
      message
      field
    }
  }
}`},so={id:`efd67d4a70cd835868ee1cc9ea82a0e716c09669c7c048404ba4a6dc160d596c`,name:`FlxDonationApprove`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxDonationApprove($id: Int!) {
  flxDonationApprove(input: { id: $id }) {
    message
    errors {
      message
      field
    }
  }
}`},co={id:`aa04db165b7b8ae704dab1c83717bd559270b01a2531b5206418afa05687ce40`,name:`FlxDonationCertificates`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxDonationCertificates($id: Int!, $action: FlxDonationCertificateAction!) {
  flxDonationCertificates(input: { id: $id, action: $action }) {
    message
    errors {
      message
      field
    }
  }
}`},lo={id:`84d77ec43e495f69d886692e7ec884b1e2e1ea0ae5ecaf136b66480c4a901deb`,name:`FlxDonationImportDelete`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxDonationImportDelete($input: FlxDonationImportDeleteInput!) {
  flxDonationImportDelete(input: $input) {
    message
    errors {
      message
      field
    }
  }
}`},uo={id:`b3dae12f61e71b0d78d82af93a61215d16296e8a06e30a47c32183920f6cc501`,name:`FlxDonationImportSave`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxDonationImportSave($input: FlxDonationImportSaveInput!) {
  flxDonationImportSave(input: $input) {
    message
    state
    errors {
      message
      field
    }
  }
}`},fo={id:`61e5f0c3eabb4a73f404303ded293105b0d87317a491d2476b091eb66aedec48`,name:`FlxDonationImportStep`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxDonationImportStep($input: FlxDonationImportStepInput!) {
  flxDonationImportStep(input: $input) {
    message
    done
    errors {
      message
      field
    }
  }
}`},po={id:`dfd2cb5f56000bf08d0cf3560677ab724abe2d2ef556a587cec214fb51c92b87`,name:`FlxDonationLayoutSave`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxDonationLayoutSave($main: [String!]!, $side: [String!]!, $closed: [String!]!) {
  flxDonationLayoutSave(input: { main: $main, side: $side, closed: $closed }) {
    ok
    errors {
      message
      field
    }
  }
}`},mo={id:`9580f321f30fa000f8b0b86422306eded9845a8ffa5e1b9c24898da08cb7d992`,name:`FlxDonationNoteAdd`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxDonationNoteAdd($id: Int!, $text: String!, $customer: Boolean) {
  flxDonationNoteAdd(input: { id: $id, text: $text, customer: $customer }) {
    message
    errors {
      message
      field
    }
  }
}`},ho={id:`6479af3b3a9e0990536f0a33af75eb37dff2edc6a39a3286d16972881cc44a5f`,name:`FlxDonationNoteDelete`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxDonationNoteDelete($id: Int!, $noteId: Int!) {
  flxDonationNoteDelete(input: { id: $id, noteId: $noteId }) {
    message
    errors {
      message
      field
    }
  }
}`},go={id:`3a9703c772601f5ac0c55fbe679802831897a1043453a1b03607fc6d676a96ff`,name:`FlxDonationPartnerPaymentAdd`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxDonationPartnerPaymentAdd($input: FlxDonationPartnerPaymentAddInput!) {
  flxDonationPartnerPaymentAdd(input: $input) {
    message
    errors {
      message
      field
    }
  }
}`},_o={id:`ff6bb1ef39db7b4161288747805c06b96d7880434db834b9df87c53faf9e5bd3`,name:`FlxDonationPartnerPaymentDelete`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxDonationPartnerPaymentDelete($input: FlxDonationPartnerPaymentDeleteInput!) {
  flxDonationPartnerPaymentDelete(input: $input) {
    message
    errors {
      message
      field
    }
  }
}`},vo={id:`2fc27e5a2a7faeb374ecde53f4a95759dbe092a708564a5cc733ae9c24729631`,name:`FlxDonationPartnerPriceAdd`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxDonationPartnerPriceAdd($input: FlxDonationPartnerPriceAddInput!) {
  flxDonationPartnerPriceAdd(input: $input) {
    message
    errors {
      message
      field
    }
  }
}`},yo={id:`74d442b51511bacbd435e2fdf7d98961e10016f8891a931df3da3beaa8a36eca`,name:`FlxDonationPartnerPriceDelete`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxDonationPartnerPriceDelete($input: FlxDonationPartnerPriceDeleteInput!) {
  flxDonationPartnerPriceDelete(input: $input) {
    message
    errors {
      message
      field
    }
  }
}`},bo={id:`9143683aad711073fe49aabb3104fe2c547d964840075be7e8f21effcf59aec8`,name:`FlxDonationPartnerPriceToggle`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxDonationPartnerPriceToggle($input: FlxDonationPartnerPriceToggleInput!) {
  flxDonationPartnerPriceToggle(input: $input) {
    message
    errors {
      message
      field
    }
  }
}`},xo={id:`e1ba7e4eb9d174a2cfe6c2b2a9f949762abe56dee1d0316ec69ded17aedff39a`,name:`FlxDonationPartnerReprice`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxDonationPartnerReprice($input: FlxDonationPartnerRepriceInput!) {
  flxDonationPartnerReprice(input: $input) {
    message
    errors {
      message
      field
    }
  }
}`},So={id:`1afa7039296109309f349a1e9cfedc4598fd88a3833065b7d3bd7b6c5a753dae`,name:`FlxDonationPartnerSave`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxDonationPartnerSave($input: FlxDonationPartnerSaveInput!) {
  flxDonationPartnerSave(input: $input) {
    message
    databaseId
    errors {
      message
      field
    }
  }
}`},Co={id:`371a8a5e0f454b6782994ba763a7b3e298849a38efd08abd7af7302478c866ae`,name:`FlxDonationRefund`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxDonationRefund($id: Int!, $amount: Float!) {
  flxDonationRefund(input: { id: $id, amount: $amount }) {
    message
    errors {
      message
      field
    }
  }
}`},wo={id:`d09c321ce7b02597fc41bcda3f3d98e7c319834b9f12f7aca0ac511b98f261ed`,name:`FlxDonationReject`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxDonationReject($id: Int!, $reason: String!, $notify: Boolean) {
  flxDonationReject(input: { id: $id, reason: $reason, notify: $notify }) {
    message
    errors {
      message
      field
    }
  }
}`},To={id:`af4bde9d0c1d3999fcda2f92c7bbe23dd284474826c2a459b8ce785d6c321e28`,name:`FlxDonationReportDelete`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxDonationReportDelete($input: FlxDonationReportDeleteInput!) {
  flxDonationReportDelete(input: $input) {
    message
    errors {
      message
      field
    }
  }
}`},Eo={id:`d6a70e5eb0876fc2447e1b5ffd1d0e82e65c50d0817cb276a520e3b165b8ac97`,name:`FlxDonationReportSave`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxDonationReportSave($input: FlxDonationReportSaveInput!) {
  flxDonationReportSave(input: $input) {
    message
    id
    errors {
      message
      field
    }
  }
}`},Do={id:`d86512c3c1d7966f0942f0bae8fece63186d5e542c9503bccfef684b81c1df44`,name:`FlxDonationRequest`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxDonationRequest($input: FlxDonationRequestInput!) {
  flxDonationRequest(input: $input) {
    message
    payUrl
    whatsappUrl
    emailed
    errors {
      message
      field
    }
  }
}`},Oo={id:`24adc3d2339517af760ccc138569f16a2fdcfae616688686d94b25c11453c734`,name:`FlxDonationSaveNames`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxDonationSaveNames($id: Int!, $names: [FlxDonationNameInput!]!) {
  flxDonationSaveNames(input: { id: $id, names: $names }) {
    message
    errors {
      message
      field
    }
  }
}`},ko={id:`bb712ac3efc8d408d4f558e7abc8c5605a350cc4831626730a835b0fff078283`,name:`FlxDonationsBulk`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxDonationsBulk($ids: [Int!]!, $action: FlxDonationBulkAction!) {
  flxDonationsBulk(input: { ids: $ids, action: $action }) {
    done
    message
    errors {
      message
      field
    }
  }
}`},Ao={id:`69187e77567c55d51ee8de2efa8afae0069196d131e6a00012747cb782e869ae`,name:`FlxDonationSetReferral`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxDonationSetReferral($id: Int!, $referralId: Int!) {
  flxDonationSetReferral(input: { id: $id, referralId: $referralId }) {
    message
    errors {
      message
      field
    }
  }
}`},jo={id:`7627fae551986ae1a794441888c6191ffbe91ecb6a41c5809ce8781c910df6a5`,name:`FlxDonationSetStatus`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxDonationSetStatus($id: Int!, $status: String!) {
  flxDonationSetStatus(input: { id: $id, status: $status }) {
    message
    errors {
      message
      field
    }
  }
}`},Mo={id:`eb2bfe6283664a0e3cf0c79de33717c8703adb7a5b1a7450e50ff47a055fdd31`,name:`FlxDonationSettingsBackfill`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxDonationSettingsBackfill($input: FlxDonationSettingsBackfillInput!) {
  flxDonationSettingsBackfill(input: $input) {
    message
    errors {
      message
      field
    }
  }
}`},No={id:`4225c48d6de114b2891821b4c49be40b9e01aee7aa9ac1ecb0f2744b2ae875ba`,name:`FlxDonationSettingsCategories`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxDonationSettingsCategories($input: FlxDonationSettingsCategoriesInput!) {
  flxDonationSettingsCategories(input: $input) {
    message
    errors {
      message
      field
    }
  }
}`},Po={id:`34bb0994fe911a2e7f6a99c31d281d99b5a59db7cb1fd05093e983e69387c608`,name:`FlxDonationSettingsGeneral`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxDonationSettingsGeneral($input: FlxDonationSettingsGeneralInput!) {
  flxDonationSettingsGeneral(input: $input) {
    message
    errors {
      message
      field
    }
  }
}`},Fo={id:`525fc0b9260f7bd63c61c0ca4de8c231e23f854fc8bc381904a3ef0ff6cfc2d3`,name:`FlxDonationSettingsOrganisation`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxDonationSettingsOrganisation($input: FlxDonationSettingsOrganisationInput!) {
  flxDonationSettingsOrganisation(input: $input) {
    message
    errors {
      message
      field
    }
  }
}`},Io={id:`c9d1f089bdcec758fad836e6d3e872b4eb3d54c4c6ffcc61efea631487f5f25a`,name:`FlxDonationSettingsTabs`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxDonationSettingsTabs($input: FlxDonationSettingsTabsInput!) {
  flxDonationSettingsTabs(input: $input) {
    message
    errors {
      message
      field
    }
  }
}`},Lo={id:`0abceed04ca825c9bf79650388a17aaeb283f8c754b3f8bcac3fec8bbd4fba54`,name:`FlxDonationSettingsTrack`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxDonationSettingsTrack($input: FlxDonationSettingsTrackInput!) {
  flxDonationSettingsTrack(input: $input) {
    message
    errors {
      message
      field
    }
  }
}`},Ro={id:`567f3485daa2c2bf3291245afd724fd6227d421419288776cec67d119bef394b`,name:`FlxDonationTrackApply`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxDonationTrackApply($input: FlxDonationTrackApplyInput!) {
  flxDonationTrackApply(input: $input) {
    message
    warning
    errors {
      message
      field
    }
  }
}`},zo={id:`98316271a7ab7857206f35916fc04f2fe26564eede4f06809249097eb5e61ba5`,name:`FlxDonationTrackConsent`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxDonationTrackConsent($ids: [Int!], $donationId: Int, $how: String) {
  flxDonationTrackConsent(
    input: { ids: $ids, donationId: $donationId, how: $how }
  ) {
    message
    errors {
      message
      field
    }
  }
}`},Bo={id:`1de88f8de73f9c647b929036b83398c900a209bd44d2ac82a0e5ce95451130a1`,name:`FlxDonationTrackEdit`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxDonationTrackEdit($input: FlxDonationTrackEditInput!) {
  flxDonationTrackEdit(input: $input) {
    message
    errors {
      message
      field
    }
  }
}`},Vo={id:`f7f19f8514a5f7864ad1d69da3cd495c64e418d78e9012b19bf46b2d3b52f5a2`,name:`FlxDonationTrackFileRemove`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxDonationTrackFileRemove($input: FlxDonationTrackFileRemoveInput!) {
  flxDonationTrackFileRemove(input: $input) {
    message
    errors {
      message
      field
    }
  }
}`},Ho={id:`ef03b1a6c986dc254f7928a0abc9d463d7efaf153143833ab211f771d2120765`,name:`FlxDonationTrackFileSend`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxDonationTrackFileSend($input: FlxDonationTrackFileSendInput!) {
  flxDonationTrackFileSend(input: $input) {
    message
    errors {
      message
      field
    }
  }
}`},Uo={id:`bf40a69805454aba84bc9781379d81e01915ab8a11ee002dbaa653f238e6846e`,name:`FlxDonationTrackMove`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxDonationTrackMove($input: FlxDonationTrackMoveInput!) {
  flxDonationTrackMove(input: $input) {
    message
    warning
    errors {
      message
      field
    }
  }
}`},Wo={id:`1135616b5139f6b81f700026e68f828e5b91b1c3522de16ebb5eb4497e37b937`,name:`FlxDonationTrackNote`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxDonationTrackNote($input: FlxDonationTrackNoteInput!) {
  flxDonationTrackNote(input: $input) {
    message
    errors {
      message
      field
    }
  }
}`},Go={id:`eda6fbddda92b1100f0994df6176df9c1a1cb60e007293cc3c281dc6526f485f`,name:`FlxDonationTypeDelete`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxDonationTypeDelete($id: Int!) {
  flxDonationTypeDelete(input: { id: $id }) {
    message
    errors {
      message
      field
    }
  }
}`},Ko={id:`9c5e22d0fe5178e9ad6bd430930ae433ff14ad2c5fcae34909cf4ecc9a305cde`,name:`FlxDonationTypeMove`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxDonationTypeMove($id: Int!, $up: Boolean!) {
  flxDonationTypeMove(input: { id: $id, up: $up }) {
    message
    errors {
      message
      field
    }
  }
}`},qo={id:`8403234e422dfe7a55652c65f0d5b8aacaa814d8bb91905a280ca5ec66690cd3`,name:`FlxDonationTypeSamples`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxDonationTypeSamples($key: String!) {
  flxDonationTypeSamples(input: { key: $key }) {
    message
    errors {
      message
      field
    }
  }
}`},Jo={id:`b95fe0f6b9d3cb211fbd6496162fc5707ae9a365168a2ac2b4021c7226dd1186`,name:`FlxDonationTypeSave`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxDonationTypeSave($input: FlxDonationTypeSaveInput!) {
  flxDonationTypeSave(input: $input) {
    message
    databaseId
    warning
    errors {
      message
      field
    }
  }
}`},Yo={id:`ddcf9909b13c0656e826a34a5353b05151cc9876bda2aa4c2a31186d07fa8081`,name:`FlxDonationTypeSetStatus`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxDonationTypeSetStatus($id: Int!, $status: FlxDonationTypeStatus!) {
  flxDonationTypeSetStatus(input: { id: $id, status: $status }) {
    message
    errors {
      message
      field
    }
  }
}`},Xo={id:`ba4cccce694ad4a055f6791126f7c51cb03f598a55bc38793fb921d7b9789ec7`,name:`FlxDonorSave`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxDonorSave($id: Int!, $consentKvkk: Boolean!, $consentEmail: Boolean!, $consentSms: Boolean!, $note: String!) {
  flxDonorSave(
    input: {
      id: $id
      consentKvkk: $consentKvkk
      consentEmail: $consentEmail
      consentSms: $consentSms
      note: $note
    }
  ) {
    message
    errors {
      message
      field
    }
  }
}`},Zo={id:`61dca741b4cda6ec8f60505b8548df2e5d33c72546464ffa58e107cc85ba83d5`,name:`FlxFilesAiEdit`,kind:`mutation`,plugin:`flx-files`,document:`mutation FlxFilesAiEdit($input: FlxFilesAiEditInput!) {
  flxFilesAiEdit(input: $input) {
    content
    note
    errors {
      ...FlxFilesUserError
    }
  }
}

fragment FlxFilesUserError on FlxUserError {
  code
  message
  field
}`},Qo={id:`32abcee8e0a969a62b439f52fbce12c71c847005925cfae133f29ebb40068a31`,name:`FlxFilesAiExplain`,kind:`mutation`,plugin:`flx-files`,document:`mutation FlxFilesAiExplain($input: FlxFilesAiExplainInput!) {
  flxFilesAiExplain(input: $input) {
    answer
    errors {
      ...FlxFilesUserError
    }
  }
}

fragment FlxFilesUserError on FlxUserError {
  code
  message
  field
}`},$o={id:`11c4bcaba7b6a88fc32514cdc6c72fa7eddee29ae51a30d924c9ef337ae01482`,name:`FlxFilesBootstrap`,kind:`query`,plugin:`flx-files`,document:`query FlxFilesBootstrap {
  flxFilesConfig {
    rootPath
    rootName
    uploadsPath
    uploadsUrl
    homeUrl
    fileUrl
    host
    writable
    chunkSize
    aiReady
  }
  flxFilesSettings {
    ...FlxFilesSettingsFields
  }
}

fragment FlxFilesSettingsFields on FlxFilesSettings {
  trashDays
  versions
  quotaGb
  showHidden
  mcpWrite
  aiCode
  shared
}`},es={id:`4f023bb510e149c91f1629825589973c85cae4835fa812ad549677ba6980d5bc`,name:`FlxFilesChmod`,kind:`mutation`,plugin:`flx-files`,document:`mutation FlxFilesChmod($input: FlxFilesChmodInput!) {
  flxFilesChmod(input: $input) {
    item {
      ...FlxFilesItemFields
    }
    errors {
      ...FlxFilesUserError
    }
  }
}

fragment FlxFilesItemFields on FlxFilesItem {
  name
  path
  isDir
  kind
  extension
  size
  modified {
    iso
    label
    relative
    timestamp
  }
  permissions
  writable
  locked
  core
  sensitive
  shared
  isLink
  itemCount
}

fragment FlxFilesUserError on FlxUserError {
  code
  message
  field
}`},ts={id:`f68b3adcc3c580e155d2613c5ebd32eda97074945cf130cd3b0c3aa8b15796e9`,name:`FlxFilesCopy`,kind:`mutation`,plugin:`flx-files`,document:`mutation FlxFilesCopy($input: FlxFilesCopyInput!) {
  flxFilesCopy(input: $input) {
    items {
      ...FlxFilesItemFields
    }
    failed {
      ...FlxFilesFailureFields
    }
    errors {
      ...FlxFilesUserError
    }
  }
}

fragment FlxFilesFailureFields on FlxFilesFailure {
  path
  message
}

fragment FlxFilesItemFields on FlxFilesItem {
  name
  path
  isDir
  kind
  extension
  size
  modified {
    iso
    label
    relative
    timestamp
  }
  permissions
  writable
  locked
  core
  sensitive
  shared
  isLink
  itemCount
}

fragment FlxFilesUserError on FlxUserError {
  code
  message
  field
}`},ns={id:`9a932876948ac21226ac489170974c79b8567a55bd985e88b64f69a0f76baee6`,name:`FlxFilesDisk`,kind:`query`,plugin:`flx-files`,document:`query FlxFilesDisk($refresh: Boolean) {
  flxFilesDisk(refresh: $refresh) {
    usedBytes
    totalBytes
    fileCount
    measured
    scanning
  }
}`},rs={id:`f669e131af94b4ab873afbea5a686bef1d50491e121c61abf6d622f7de7ee944`,name:`FlxFilesDuplicate`,kind:`mutation`,plugin:`flx-files`,document:`mutation FlxFilesDuplicate($input: FlxFilesDuplicateInput!) {
  flxFilesDuplicate(input: $input) {
    items {
      ...FlxFilesItemFields
    }
    failed {
      ...FlxFilesFailureFields
    }
    errors {
      ...FlxFilesUserError
    }
  }
}

fragment FlxFilesFailureFields on FlxFilesFailure {
  path
  message
}

fragment FlxFilesItemFields on FlxFilesItem {
  name
  path
  isDir
  kind
  extension
  size
  modified {
    iso
    label
    relative
    timestamp
  }
  permissions
  writable
  locked
  core
  sensitive
  shared
  isLink
  itemCount
}

fragment FlxFilesUserError on FlxUserError {
  code
  message
  field
}`},is={id:`68f93e146bd77ed04fea958b274e19984ff9fea5474d5c1818fea7a00976d3aa`,name:`FlxFilesFile`,kind:`query`,plugin:`flx-files`,document:`query FlxFilesFile($path: String!) {
  flxFilesFile(path: $path) {
    hash
    content
    item {
      ...FlxFilesItemFields
    }
  }
}

fragment FlxFilesItemFields on FlxFilesItem {
  name
  path
  isDir
  kind
  extension
  size
  modified {
    iso
    label
    relative
    timestamp
  }
  permissions
  writable
  locked
  core
  sensitive
  shared
  isLink
  itemCount
}`},as={id:`eff7fe14bc929cb4523e5cc13b4c9944073068de7ed0704080b8676ab83e75da`,name:`FlxFilesFolder`,kind:`query`,plugin:`flx-files`,document:`query FlxFilesFolder($path: String!, $first: Int = 500, $after: String, $sort: FlxFilesSort, $order: FlxFilesOrder, $hidden: Boolean, $foldersOnly: Boolean, $countItems: Boolean) {
  flxFilesFolder(path: $path) {
    path
    parent
    dir {
      ...FlxFilesItemFields
    }
    items(
      first: $first
      after: $after
      sort: $sort
      order: $order
      hidden: $hidden
      foldersOnly: $foldersOnly
      countItems: $countItems
    ) {
      totalCount
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        ...FlxFilesItemFields
      }
    }
  }
}

fragment FlxFilesItemFields on FlxFilesItem {
  name
  path
  isDir
  kind
  extension
  size
  modified {
    iso
    label
    relative
    timestamp
  }
  permissions
  writable
  locked
  core
  sensitive
  shared
  isLink
  itemCount
}`},os={id:`3df09f77ce66415c30bf3f11448063018063298f8afe8693354151f339789a2d`,name:`FlxFilesFolderCreate`,kind:`mutation`,plugin:`flx-files`,document:`mutation FlxFilesFolderCreate($input: FlxFilesFolderCreateInput!) {
  flxFilesFolderCreate(input: $input) {
    item {
      ...FlxFilesItemFields
    }
    errors {
      ...FlxFilesUserError
    }
  }
}

fragment FlxFilesItemFields on FlxFilesItem {
  name
  path
  isDir
  kind
  extension
  size
  modified {
    iso
    label
    relative
    timestamp
  }
  permissions
  writable
  locked
  core
  sensitive
  shared
  isLink
  itemCount
}

fragment FlxFilesUserError on FlxUserError {
  code
  message
  field
}`},ss={id:`df297c445606cc8674482cb2a7dad93ef00b19f27724a00e88ff1013a86847bc`,name:`FlxFilesLog`,kind:`query`,plugin:`flx-files`,document:`query FlxFilesLog($first: Int = 50, $after: String, $path: String, $via: FlxFilesVia) {
  flxFilesLog(first: $first, after: $after, path: $path, via: $via) {
    totalCount
    pageInfo {
      hasNextPage
      endCursor
    }
    nodes {
      action
      path
      to
      user
      userId
      via
      when {
        iso
        label
        relative
      }
    }
  }
}`},cs={id:`ed9598e1137f47c40a7f58d684fd9cd4a825c7389ea9a74ee2d41891f38db51c`,name:`FlxFilesMove`,kind:`mutation`,plugin:`flx-files`,document:`mutation FlxFilesMove($input: FlxFilesMoveInput!) {
  flxFilesMove(input: $input) {
    items {
      ...FlxFilesItemFields
    }
    failed {
      ...FlxFilesFailureFields
    }
    errors {
      ...FlxFilesUserError
    }
  }
}

fragment FlxFilesFailureFields on FlxFilesFailure {
  path
  message
}

fragment FlxFilesItemFields on FlxFilesItem {
  name
  path
  isDir
  kind
  extension
  size
  modified {
    iso
    label
    relative
    timestamp
  }
  permissions
  writable
  locked
  core
  sensitive
  shared
  isLink
  itemCount
}

fragment FlxFilesUserError on FlxUserError {
  code
  message
  field
}`},ls={id:`4fda84d50728f46b957ba8c54dd0ddfa92f51531d8881ae73a899645d69dda5b`,name:`FlxFilesRename`,kind:`mutation`,plugin:`flx-files`,document:`mutation FlxFilesRename($input: FlxFilesRenameInput!) {
  flxFilesRename(input: $input) {
    item {
      ...FlxFilesItemFields
    }
    errors {
      ...FlxFilesUserError
    }
  }
}

fragment FlxFilesItemFields on FlxFilesItem {
  name
  path
  isDir
  kind
  extension
  size
  modified {
    iso
    label
    relative
    timestamp
  }
  permissions
  writable
  locked
  core
  sensitive
  shared
  isLink
  itemCount
}

fragment FlxFilesUserError on FlxUserError {
  code
  message
  field
}`},us={id:`1a3f6c38af3fdde3ce542ed5459d58bc51e2e0531923742d050c3944e43fbfc6`,name:`FlxFilesRevert`,kind:`mutation`,plugin:`flx-files`,document:`mutation FlxFilesRevert($input: FlxFilesRevertInput!) {
  flxFilesRevert(input: $input) {
    file {
      hash
      content
      item {
        ...FlxFilesItemFields
      }
    }
    errors {
      ...FlxFilesUserError
    }
  }
}

fragment FlxFilesItemFields on FlxFilesItem {
  name
  path
  isDir
  kind
  extension
  size
  modified {
    iso
    label
    relative
    timestamp
  }
  permissions
  writable
  locked
  core
  sensitive
  shared
  isLink
  itemCount
}

fragment FlxFilesUserError on FlxUserError {
  code
  message
  field
}`},ds={id:`5356c293231db15f518a757f5eb788d353ec8f33108eb57039c272de7e36fff4`,name:`FlxFilesSearch`,kind:`query`,plugin:`flx-files`,document:`query FlxFilesSearch($path: String!, $query: String!, $content: Boolean) {
  flxFilesSearch(path: $path, query: $query, content: $content) {
    query
    partial
    results {
      ...FlxFilesItemFields
      matches {
        line
        text
      }
    }
  }
}

fragment FlxFilesItemFields on FlxFilesItem {
  name
  path
  isDir
  kind
  extension
  size
  modified {
    iso
    label
    relative
    timestamp
  }
  permissions
  writable
  locked
  core
  sensitive
  shared
  isLink
  itemCount
}`},fs={id:`47f5421ba6b9e20badaeb414b94d527088d2bfd140e32f7a147a3c730d4c5041`,name:`FlxFilesSettingsUpdate`,kind:`mutation`,plugin:`flx-files`,document:`mutation FlxFilesSettingsUpdate($input: FlxFilesSettingsUpdateInput!) {
  flxFilesSettingsUpdate(input: $input) {
    settings {
      ...FlxFilesSettingsFields
    }
    errors {
      ...FlxFilesUserError
    }
  }
}

fragment FlxFilesSettingsFields on FlxFilesSettings {
  trashDays
  versions
  quotaGb
  showHidden
  mcpWrite
  aiCode
  shared
}

fragment FlxFilesUserError on FlxUserError {
  code
  message
  field
}`},ps={id:`67739f018af821391785f275b9817550d051b7dad1879bcd1e491c84931c3314`,name:`FlxFilesShare`,kind:`mutation`,plugin:`flx-files`,document:`mutation FlxFilesShare($input: FlxFilesShareInput!) {
  flxFilesShare(input: $input) {
    shared
    shortcode
    errors {
      ...FlxFilesUserError
    }
  }
}

fragment FlxFilesUserError on FlxUserError {
  code
  message
  field
}`},ms={id:`714c52700ef0d6771f581011a651a3c23a0fe8e8ba99395c93d621c7cb988b4a`,name:`FlxFilesSize`,kind:`query`,plugin:`flx-files`,document:`query FlxFilesSize($path: String!) {
  flxFilesSize(path: $path) {
    bytes
    files
    folders
    partial
  }
}`},hs={id:`770f0507a338ab54a68921d53536c2521475117d015f2ecbae7c73c9836e5f8e`,name:`FlxFilesTrash`,kind:`mutation`,plugin:`flx-files`,document:`mutation FlxFilesTrash($input: FlxFilesTrashInput!) {
  flxFilesTrash(input: $input) {
    trashed {
      path
      trashId
    }
    failed {
      ...FlxFilesFailureFields
    }
    errors {
      ...FlxFilesUserError
    }
  }
}

fragment FlxFilesFailureFields on FlxFilesFailure {
  path
  message
}

fragment FlxFilesUserError on FlxUserError {
  code
  message
  field
}`},gs={id:`e7695dfcf0d582a7b2aac6dff97e29d64d15b8aacebe1bb54905fc69dac327a1`,name:`FlxFilesTrashList`,kind:`query`,plugin:`flx-files`,document:`query FlxFilesTrashList($first: Int = 200, $after: String) {
  flxFilesTrash {
    days
    items(first: $first, after: $after) {
      totalCount
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        id
        name
        path
        isDir
        kind
        size
        deleted {
          iso
          label
          relative
        }
        until
        user
        via
      }
    }
  }
}`},_s={id:`2f986646c02a7e0cbfc324e66a5f57e02434a3b14c8137f0586fb3800647cb98`,name:`FlxFilesTrashPurge`,kind:`mutation`,plugin:`flx-files`,document:`mutation FlxFilesTrashPurge($input: FlxFilesTrashPurgeInput!) {
  flxFilesTrashPurge(input: $input) {
    removed
    failed {
      ...FlxFilesFailureFields
    }
    errors {
      ...FlxFilesUserError
    }
  }
}

fragment FlxFilesFailureFields on FlxFilesFailure {
  path
  message
}

fragment FlxFilesUserError on FlxUserError {
  code
  message
  field
}`},vs={id:`ae8ec6576f6d062c32245c2784087a446d828c8ed7f09e69761abbf62429ddaa`,name:`FlxFilesTrashRestore`,kind:`mutation`,plugin:`flx-files`,document:`mutation FlxFilesTrashRestore($input: FlxFilesTrashRestoreInput!) {
  flxFilesTrashRestore(input: $input) {
    items {
      ...FlxFilesItemFields
    }
    failed {
      ...FlxFilesFailureFields
    }
    errors {
      ...FlxFilesUserError
    }
  }
}

fragment FlxFilesFailureFields on FlxFilesFailure {
  path
  message
}

fragment FlxFilesItemFields on FlxFilesItem {
  name
  path
  isDir
  kind
  extension
  size
  modified {
    iso
    label
    relative
    timestamp
  }
  permissions
  writable
  locked
  core
  sensitive
  shared
  isLink
  itemCount
}

fragment FlxFilesUserError on FlxUserError {
  code
  message
  field
}`},ys={id:`d75223e3edb904ea34d2c371549694e223391ed1969dcb5eb23fa6e8350d6775`,name:`FlxFilesUnzip`,kind:`mutation`,plugin:`flx-files`,document:`mutation FlxFilesUnzip($input: FlxFilesUnzipInput!) {
  flxFilesUnzip(input: $input) {
    path
    fileCount
    errors {
      ...FlxFilesUserError
    }
  }
}

fragment FlxFilesUserError on FlxUserError {
  code
  message
  field
}`},bs={id:`f0d2ddd90670e48e6ecda7e06b56f5ed9687520d1a05c430b6f7d6e2269e8e5d`,name:`FlxFilesVersionContent`,kind:`query`,plugin:`flx-files`,document:`query FlxFilesVersionContent($path: String!, $versionId: String!) {
  flxFilesVersionContent(path: $path, versionId: $versionId)
}`},xs={id:`6723e081addb1e78d9fbf04474e63ac1877473e63ee8fa3e83bd70f8d13b0272`,name:`FlxFilesVersions`,kind:`query`,plugin:`flx-files`,document:`query FlxFilesVersions($path: String!) {
  flxFilesVersions(path: $path) {
    id
    saved {
      iso
      label
      relative
    }
    size
    user
    via
  }
}`},Ss={id:`723e828c659888ada86d76eaf190cb45ba9d65731e4474ab57051f8cd19db9b6`,name:`FlxFilesWrite`,kind:`mutation`,plugin:`flx-files`,document:`mutation FlxFilesWrite($input: FlxFilesWriteInput!) {
  flxFilesWrite(input: $input) {
    file {
      hash
      item {
        ...FlxFilesItemFields
      }
    }
    errors {
      ...FlxFilesUserError
    }
  }
}

fragment FlxFilesItemFields on FlxFilesItem {
  name
  path
  isDir
  kind
  extension
  size
  modified {
    iso
    label
    relative
    timestamp
  }
  permissions
  writable
  locked
  core
  sensitive
  shared
  isLink
  itemCount
}

fragment FlxFilesUserError on FlxUserError {
  code
  message
  field
}`},Cs={id:`32203b0cbb4dd23257d8028daf389e5819361d7e3352f1ddab908a7459ba9244`,name:`FlxFilesZip`,kind:`mutation`,plugin:`flx-files`,document:`mutation FlxFilesZip($input: FlxFilesZipInput!) {
  flxFilesZip(input: $input) {
    item {
      ...FlxFilesItemFields
    }
    errors {
      ...FlxFilesUserError
    }
  }
}

fragment FlxFilesItemFields on FlxFilesItem {
  name
  path
  isDir
  kind
  extension
  size
  modified {
    iso
    label
    relative
    timestamp
  }
  permissions
  writable
  locked
  core
  sensitive
  shared
  isLink
  itemCount
}

fragment FlxFilesUserError on FlxUserError {
  code
  message
  field
}`},ws={id:`713a143114cb6e449e08a7cb6a321cac87df11660a0ce836a155f5e1f9495517`,name:`FlxFormsAddons`,kind:`query`,plugin:`flx-forms`,document:`query FlxFormsAddons {
  flxFormsAddons {
    ...FlxFormsAddonAll
  }
}

fragment FlxFormsAddonAll on FlxFormsAddon {
  key
  title
  description
  enabled
  available
  disabledFunctions
  missingFunctions
}`},Ts={id:`06f82da1ef22e541c03a6581419286a4c0508b63e3f11c3f1f806d479f7c15e0`,name:`FlxFormsAdminForms`,kind:`query`,plugin:`flx-forms`,document:`query FlxFormsAdminForms($first: Int, $after: String, $search: String, $type: String) {
  flxFormsAdminForms(first: $first, after: $after, search: $search, type: $type) {
    totalCount
    pageInfo {
      hasNextPage
      endCursor
    }
    nodes {
      ...FlxFormsAdminForm
    }
  }
}

fragment FlxFormsAdminForm on FlxFormsAdminForm {
  databaseId
  title
  formType
  createdAt {
    ...FlxFormsDate
  }
  responses
  unread
  lastResponseAt {
    ...FlxFormsDate
  }
  shortcode
  editUrl
}

fragment FlxFormsDate on FlxDateTime {
  iso
  label
  relative
}`},Es={id:`299d26f87667d30e8b26f9c05c588ddce1a60efcdc97bd21db6ef7b1040b1579`,name:`FlxFormsAutomationDefault`,kind:`mutation`,plugin:`flx-forms`,document:`mutation FlxFormsAutomationDefault($input: FlxFormsAutomationDefaultInput!) {
  flxFormsAutomationDefault(input: $input) {
    id
    errors {
      code
      message
      field
    }
  }
}`},Ds={id:`baad683e17ced5cd93430871dc0a171bdfc0abe6aff506c44f22a7a5f4bfd43e`,name:`FlxFormsAutomationDelete`,kind:`mutation`,plugin:`flx-forms`,document:`mutation FlxFormsAutomationDelete($input: FlxFormsAutomationDeleteInput!) {
  flxFormsAutomationDelete(input: $input) {
    deleted
    errors {
      code
      message
      field
    }
  }
}`},Os={id:`352e45f8df2a379ee7e0ce07615a79247ea03b565ed6e38b78a9d26ca4606b66`,name:`FlxFormsAutomationDonationForm`,kind:`mutation`,plugin:`flx-forms`,document:`mutation FlxFormsAutomationDonationForm($input: FlxFormsAutomationDonationFormInput!) {
  flxFormsAutomationDonationForm(input: $input) {
    formId
    shortcode
    errors {
      code
      message
      field
    }
  }
}`},ks={id:`7669bd984622495f20e77ba28db78a96652fc85521a25a208454cb0629dccf4e`,name:`FlxFormsAutomationDuplicate`,kind:`mutation`,plugin:`flx-forms`,document:`mutation FlxFormsAutomationDuplicate($input: FlxFormsAutomationDuplicateInput!) {
  flxFormsAutomationDuplicate(input: $input) {
    id
    errors {
      code
      message
      field
    }
  }
}`},As={id:`8b9cdec4e018c6ae2bc1c49790eef6388d17177829b30e67d3fe8c2a071b49d9`,name:`FlxFormsAutomationEditor`,kind:`query`,plugin:`flx-forms`,document:`query FlxFormsAutomationEditor($id: Int!) {
  flxFormsAutomationEditor(id: $id)
}`},js={id:`de77ee4b18affb54870b7d9488fa28ded2400f878a9af23528e0238e88c9e50a`,name:`FlxFormsAutomationRuns`,kind:`query`,plugin:`flx-forms`,document:`query FlxFormsAutomationRuns {
  flxFormsAutomationRuns {
    id
    flowId
    flowTitle
    formTitle
    track
    status
    time {
      iso
      label
      relative
    }
    steps {
      type
      status
      message
    }
  }
}`},Ms={id:`81d4b8e55e99f359f909b044909560f887e2a874a7e6e0416a43fbe2c2fcfb9b`,name:`FlxFormsAutomationRunsClear`,kind:`mutation`,plugin:`flx-forms`,document:`mutation FlxFormsAutomationRunsClear($input: FlxFormsAutomationRunsClearInput!) {
  flxFormsAutomationRunsClear(input: $input) {
    cleared
    errors {
      code
      message
      field
    }
  }
}`},Ns={id:`e652dcd8018e8cb0750679aa6c5b8fa42a0221a3c67e527b644e6fe77cbb729f`,name:`FlxFormsAutomations`,kind:`query`,plugin:`flx-forms`,document:`query FlxFormsAutomations {
  flxFormsAutomations {
    certAvailable
    donationFormId
    donationFormTitle
    runCount
    maxRuns
    flows {
      id
      title
      enabled
      triggerType
      formId
      formTitle
      steps
      runs
      lastRun {
        iso
        label
        relative
      }
    }
  }
}`},Ps={id:`ee1bc986d88a76a7ebfc2a1168654b55fda9b9674d9c37415f32705c9106e6b4`,name:`FlxFormsAutomationSave`,kind:`mutation`,plugin:`flx-forms`,document:`mutation FlxFormsAutomationSave($input: FlxFormsAutomationSaveInput!) {
  flxFormsAutomationSave(input: $input) {
    flow
    errors {
      code
      message
      field
    }
  }
}`},Fs={id:`2507a2300b9159ff8d7d54e04b35e7171c4e498a777dbcb2cbb00111dbeedf5e`,name:`FlxFormsAutomationToggle`,kind:`mutation`,plugin:`flx-forms`,document:`mutation FlxFormsAutomationToggle($input: FlxFormsAutomationToggleInput!) {
  flxFormsAutomationToggle(input: $input) {
    enabled
    errors {
      code
      message
      field
    }
  }
}`},Is={id:`c3a3337b9185c9e5fd7df489ffc51f62f6dd19dbb0c0d364e62fdc2dd7750094`,name:`FlxFormsBuilderForm`,kind:`query`,plugin:`flx-forms`,document:`query FlxFormsBuilderForm($id: Int!) {
  flxFormsBuilderForm(id: $id) {
    id
    name
    type
    structure
    hash
  }
}`},Ls={id:`8e4ae85c8d6b2700fb044c909da46dec898daefc80c97f0cfbc78c3135976fbc`,name:`FlxFormsBuilderSave`,kind:`mutation`,plugin:`flx-forms`,document:`mutation FlxFormsBuilderSave($input: FlxFormsBuilderSaveInput!) {
  flxFormsBuilderSave(input: $input) {
    id
    name
    hash
    errors {
      code
      message
      field
    }
  }
}`},Rs={id:`1301cb51c03520d7e04f8bf66b8e2729eebec5f0779e345c2cbebd14678260fb`,name:`FlxFormsBuilderTemplates`,kind:`query`,plugin:`flx-forms`,document:`query FlxFormsBuilderTemplates {
  flxFormsBuilderTemplates {
    key
    title
    description
    type
    structure
  }
}`},zs={id:`cb5859d6357887ff477621844b958c592675cd4fd75c1ac63a21078ad262584c`,name:`FlxFormsClearFiles`,kind:`mutation`,plugin:`flx-forms`,document:`mutation FlxFormsClearFiles($input: FlxFormsClearFilesInput!) {
  flxFormsClearFiles(input: $input) {
    deleted
    errors {
      code
      message
      field
    }
  }
}`},Bs={id:`2b47bc767bf0e10b0a95223ab9fd1b77df74d03f0b4e3a15264b988a888b26f3`,name:`FlxFormsDashboard`,kind:`query`,plugin:`flx-forms`,document:`query FlxFormsDashboard($from: String, $to: String, $form: Int) {
  flxFormsDashboard(from: $from, to: $to, form: $form)
}`},Vs={id:`27a5a272be1add47f12cf16bea8584c099d89cab6ac58f3ceea1892cd6885eb3`,name:`FlxFormsEntries`,kind:`query`,plugin:`flx-forms`,document:`query FlxFormsEntries($first: Int, $after: String, $form: Int, $status: String, $search: String) {
  flxFormsEntries(
    first: $first
    after: $after
    form: $form
    status: $status
    search: $search
  ) {
    totalCount
    pageInfo {
      hasNextPage
      endCursor
    }
    nodes {
      ...FlxFormsEntryRow
    }
  }
}

fragment FlxFormsDate on FlxDateTime {
  iso
  label
  relative
}

fragment FlxFormsEntryRow on FlxFormsEntry {
  databaseId
  formId
  formTitle
  trackCode
  createdAt {
    ...FlxFormsDate
  }
  read
  preview
}`},Hs={id:`88cfd23cad0e1793b445e4822ddc868fbf1566f1d6c45d1dcb49ab9bbdbda8bd`,name:`FlxFormsEntriesDelete`,kind:`mutation`,plugin:`flx-forms`,document:`mutation FlxFormsEntriesDelete($input: FlxFormsEntriesDeleteInput!) {
  flxFormsEntriesDelete(input: $input) {
    deleted
    errors {
      code
      message
      field
    }
  }
}`},Us={id:`ea2b36fd2aa79da017d034d97ffc0cfef563b5dc0d4f2fd45ac9970f28fb4ea5`,name:`FlxFormsEntriesMark`,kind:`mutation`,plugin:`flx-forms`,document:`mutation FlxFormsEntriesMark($input: FlxFormsEntriesMarkInput!) {
  flxFormsEntriesMark(input: $input) {
    changed
    errors {
      code
      message
      field
    }
  }
}`},Ws={id:`19138b8f4f296fa46fbd27b05bc73a8681c5c5da01aba9d13bcd0bafcc4cc591`,name:`FlxFormsEntry`,kind:`query`,plugin:`flx-forms`,document:`query FlxFormsEntry($id: Int!) {
  flxFormsEntry(id: $id) {
    ...FlxFormsEntryFull
  }
}

fragment FlxFormsDate on FlxDateTime {
  iso
  label
  relative
}

fragment FlxFormsEntryFull on FlxFormsEntry {
  ...FlxFormsEntryRow
  ip
  closed
  fields {
    label
    value
    isLink
  }
  replies {
    databaseId
    body
    createdAt {
      ...FlxFormsDate
    }
    attachments
    byStaff
    author
    state
  }
}

fragment FlxFormsEntryRow on FlxFormsEntry {
  databaseId
  formId
  formTitle
  trackCode
  createdAt {
    ...FlxFormsDate
  }
  read
  preview
}`},Gs={id:`2d34b7edb0d62aca4a872a73a3dec2bb4133be3909fba39edc12a76cf7b91cf6`,name:`FlxFormsEntryReply`,kind:`mutation`,plugin:`flx-forms`,document:`mutation FlxFormsEntryReply($input: FlxFormsEntryReplyInput!) {
  flxFormsEntryReply(input: $input) {
    entry {
      ...FlxFormsEntryFull
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxFormsDate on FlxDateTime {
  iso
  label
  relative
}

fragment FlxFormsEntryFull on FlxFormsEntry {
  ...FlxFormsEntryRow
  ip
  closed
  fields {
    label
    value
    isLink
  }
  replies {
    databaseId
    body
    createdAt {
      ...FlxFormsDate
    }
    attachments
    byStaff
    author
    state
  }
}

fragment FlxFormsEntryRow on FlxFormsEntry {
  databaseId
  formId
  formTitle
  trackCode
  createdAt {
    ...FlxFormsDate
  }
  read
  preview
}`},Ks={id:`a40bfc24c6787d320bd2baf8ea3ee2dfe18913b9e37fe73a97fc8ad45f8b6461`,name:`FlxFormsFormDelete`,kind:`mutation`,plugin:`flx-forms`,document:`mutation FlxFormsFormDelete($input: FlxFormsFormDeleteInput!) {
  flxFormsFormDelete(input: $input) {
    deleted
    errors {
      code
      message
      field
    }
  }
}`},qs={id:`26f8528ec3ba7598799f0f988c443f06b9cc20e7942f69074f4eab722a6a4a0f`,name:`FlxFormsFormDuplicate`,kind:`mutation`,plugin:`flx-forms`,document:`mutation FlxFormsFormDuplicate($input: FlxFormsFormDuplicateInput!) {
  flxFormsFormDuplicate(input: $input) {
    form {
      ...FlxFormsAdminForm
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxFormsAdminForm on FlxFormsAdminForm {
  databaseId
  title
  formType
  createdAt {
    ...FlxFormsDate
  }
  responses
  unread
  lastResponseAt {
    ...FlxFormsDate
  }
  shortcode
  editUrl
}

fragment FlxFormsDate on FlxDateTime {
  iso
  label
  relative
}`},Js={id:`3bb78bdc7ca9e49e06ed40810e783ed145af74a030614de53387fbb38b67cef6`,name:`FlxFormsFormOptions`,kind:`query`,plugin:`flx-forms`,document:`query FlxFormsFormOptions {
  flxFormsFormOptions {
    databaseId
    title
  }
}`},Ys={id:`5b94be6812ef20daf14476e9abd74904f18c5b2844e1cb8722378d5ab1d6250f`,name:`FlxFormsPayments`,kind:`query`,plugin:`flx-forms`,document:`query FlxFormsPayments {
  flxFormsPayments {
    ...FlxFormsPaymentsAll
  }
}

fragment FlxFormsPaymentsAll on FlxFormsPayments {
  available
  limit
  checkout {
    active
    installed
    configured
    currency
    gateways
    url
  }
  payments {
    id
    date {
      iso
      label
      relative
    }
    formId
    formName
    track
    provider
    type
    interval
    amount
    currency
    formatted
    status
    statusLabel
    tone
    reference
    email
  }
}`},Xs={id:`f8699f856354d0d033ad322d5f719a235b2183882b1e4e059d0b3b2e35625377`,name:`FlxFormsSettings`,kind:`query`,plugin:`flx-forms`,document:`query FlxFormsSettings {
  flxFormsSettings {
    ...FlxFormsSettingsAll
  }
}

fragment FlxFormsSettingsAll on FlxFormsSettings {
  bootstrap
  locationPicker
  sessionDuration
  trackCodeStyle
  shortCaptcha
  showUploadedFiles
  downloadButton
  adminSeesName
  siteKey
  silentCaptcha
  adminEmail
  fromEmail
  smtp
  weeklyReport
  emailStatsReport
  emailTemplate
  emailButtonColor
  emailButtonText
  smsSender
  smsAdminNumbers
  respPreset
  respBrandColor
  respPrimary
  respPrimaryDark
  respAccent
  respText
  respTextMuted
  respBgCard
  respBgMeta
  respBgTrack
  respBgResp
  respBgEditor
  respEditorText
  respEditorPh
  respBtnText
  respFontFamily
  respFontSize
  respCustomFont
  devMode
  secretKeySet
  fromHint
  trackShortcode
  canEmailReport
  canEmailStats
}`},Zs={id:`f58f1e2dd498c32e6ec1c8ffc5d8542cc4be11fe733a233a33198ab17d135ac9`,name:`FlxFormsSettingsUpdate`,kind:`mutation`,plugin:`flx-forms`,document:`mutation FlxFormsSettingsUpdate($input: FlxFormsSettingsUpdateInput!) {
  flxFormsSettingsUpdate(input: $input) {
    settings {
      ...FlxFormsSettingsAll
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxFormsSettingsAll on FlxFormsSettings {
  bootstrap
  locationPicker
  sessionDuration
  trackCodeStyle
  shortCaptcha
  showUploadedFiles
  downloadButton
  adminSeesName
  siteKey
  silentCaptcha
  adminEmail
  fromEmail
  smtp
  weeklyReport
  emailStatsReport
  emailTemplate
  emailButtonColor
  emailButtonText
  smsSender
  smsAdminNumbers
  respPreset
  respBrandColor
  respPrimary
  respPrimaryDark
  respAccent
  respText
  respTextMuted
  respBgCard
  respBgMeta
  respBgTrack
  respBgResp
  respBgEditor
  respEditorText
  respEditorPh
  respBtnText
  respFontFamily
  respFontSize
  respCustomFont
  devMode
  secretKeySet
  fromHint
  trackShortcode
  canEmailReport
  canEmailStats
}`},Qs={id:`779fc2e7d4849b75726a3d601aeff0f2959265142adb90006411376fb493b844`,name:`FlxFormsSystem`,kind:`query`,plugin:`flx-forms`,document:`query FlxFormsSystem {
  flxFormsSystem {
    available
    checks {
      id
      source
      group
      groupLabel
      label
      status
      message
      actionUrl
      actionLabel
    }
  }
}`},$s={id:`0c0973b490d5562348adbee73d412d763f7b4e8980e713b29f046b33622ca461`,name:`FlxGraphqlScreen`,kind:`query`,plugin:`flx-graphql`,document:`query FlxGraphqlScreen {
  flxGraphqlSettings {
    ...FlxGraphqlSettingsFields
  }
  flxGraphqlStatus {
    ...FlxGraphqlStatusFields
  }
}

fragment FlxGraphqlSettingsFields on FlxGraphqlSettings {
  queryMode
  ide
  introspection
  debug
  maxDepth
  maxComplexity
  maxPage
  batchLimit
  cacheTtl
  corsOrigins
  uploadMaxMb
}

fragment FlxGraphqlStatusFields on FlxGraphqlStatus {
  endpoint
  uploadEndpoint
  source
  version
  working
  queryCount
  packageCount
  ideUrl
  useEmbeddedUrl
  checks {
    id
    label
    status
    message
  }
}`},ec={id:`4a3832103f34f85a300667d9ccecdcbebd3158b1473ddd0549833f6ae64d9ffe`,name:`FlxGraphqlSettingsUpdate`,kind:`mutation`,plugin:`flx-graphql`,document:`mutation FlxGraphqlSettingsUpdate($input: FlxGraphqlSettingsUpdateInput!) {
  flxGraphqlSettingsUpdate(input: $input) {
    settings {
      ...FlxGraphqlSettingsFields
    }
    status {
      ...FlxGraphqlStatusFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxGraphqlSettingsFields on FlxGraphqlSettings {
  queryMode
  ide
  introspection
  debug
  maxDepth
  maxComplexity
  maxPage
  batchLimit
  cacheTtl
  corsOrigins
  uploadMaxMb
}

fragment FlxGraphqlStatusFields on FlxGraphqlStatus {
  endpoint
  uploadEndpoint
  source
  version
  working
  queryCount
  packageCount
  ideUrl
  useEmbeddedUrl
  checks {
    id
    label
    status
    message
  }
}`},tc={id:`b6b9dbb8c2341ee7ef7436e8016432e56390ff11bf9a27196195f7fd4c49ce22`,name:`FlxHeadlessFrontendDelete`,kind:`mutation`,plugin:`flx-headless`,document:`mutation FlxHeadlessFrontendDelete($id: ID!) {
  flxHeadlessFrontendDelete(input: { id: $id }) {
    settings {
      ...FlxHeadlessSettingsFields
    }
    errors {
      code
      field
      message
    }
  }
}

fragment FlxHeadlessDeliveryFields on FlxHeadlessDelivery {
  time {
    iso
    label
  }
  frontendId
  frontendName
  event
  tags
  paths
  status
  ok
  message
  ms
}

fragment FlxHeadlessFrontendFields on FlxHeadlessFrontend {
  id
  name
  url
  origin
  languages
  enabled
  isDefault
  revalidateUrl
  secretSet
  secretHint
  previewPath
}

fragment FlxHeadlessSettingsFields on FlxHeadlessSettings {
  frontends {
    ...FlxHeadlessFrontendFields
  }
  wpFront
  corsOrigins
  cmsUrl
  graphqlUrl
  graphqlSettingsUrl
  persistedOnly
  languagesActive
  languages {
    code
    name
    isDefault
  }
  deliveries {
    ...FlxHeadlessDeliveryFields
  }
}`},nc={id:`2d5bef00f49121273e838c95c999990618f4b408b2170f96662ff9deac2f5e69`,name:`FlxHeadlessFrontendSave`,kind:`mutation`,plugin:`flx-headless`,document:`mutation FlxHeadlessFrontendSave($input: FlxHeadlessFrontendSaveInput!) {
  flxHeadlessFrontendSave(input: $input) {
    frontend {
      ...FlxHeadlessFrontendFields
    }
    settings {
      ...FlxHeadlessSettingsFields
    }
    errors {
      code
      field
      message
    }
  }
}

fragment FlxHeadlessDeliveryFields on FlxHeadlessDelivery {
  time {
    iso
    label
  }
  frontendId
  frontendName
  event
  tags
  paths
  status
  ok
  message
  ms
}

fragment FlxHeadlessFrontendFields on FlxHeadlessFrontend {
  id
  name
  url
  origin
  languages
  enabled
  isDefault
  revalidateUrl
  secretSet
  secretHint
  previewPath
}

fragment FlxHeadlessSettingsFields on FlxHeadlessSettings {
  frontends {
    ...FlxHeadlessFrontendFields
  }
  wpFront
  corsOrigins
  cmsUrl
  graphqlUrl
  graphqlSettingsUrl
  persistedOnly
  languagesActive
  languages {
    code
    name
    isDefault
  }
  deliveries {
    ...FlxHeadlessDeliveryFields
  }
}`},rc={id:`221a840f808f07f4ec956f3a8cbb1452d87070ac2ece04b21207badfb1a965f9`,name:`FlxHeadlessLogClear`,kind:`mutation`,plugin:`flx-headless`,document:`mutation FlxHeadlessLogClear {
  flxHeadlessLogClear(input: {  }) {
    settings {
      ...FlxHeadlessSettingsFields
    }
    errors {
      code
      field
      message
    }
  }
}

fragment FlxHeadlessDeliveryFields on FlxHeadlessDelivery {
  time {
    iso
    label
  }
  frontendId
  frontendName
  event
  tags
  paths
  status
  ok
  message
  ms
}

fragment FlxHeadlessFrontendFields on FlxHeadlessFrontend {
  id
  name
  url
  origin
  languages
  enabled
  isDefault
  revalidateUrl
  secretSet
  secretHint
  previewPath
}

fragment FlxHeadlessSettingsFields on FlxHeadlessSettings {
  frontends {
    ...FlxHeadlessFrontendFields
  }
  wpFront
  corsOrigins
  cmsUrl
  graphqlUrl
  graphqlSettingsUrl
  persistedOnly
  languagesActive
  languages {
    code
    name
    isDefault
  }
  deliveries {
    ...FlxHeadlessDeliveryFields
  }
}`},ic={id:`2c19920fe81f7414561796fda1440d6661209606f6568c394d3220797d8e57d2`,name:`FlxHeadlessRevalidateAll`,kind:`mutation`,plugin:`flx-headless`,document:`mutation FlxHeadlessRevalidateAll {
  flxHeadlessRevalidateAll(input: {  }) {
    settings {
      ...FlxHeadlessSettingsFields
    }
    errors {
      code
      field
      message
    }
  }
}

fragment FlxHeadlessDeliveryFields on FlxHeadlessDelivery {
  time {
    iso
    label
  }
  frontendId
  frontendName
  event
  tags
  paths
  status
  ok
  message
  ms
}

fragment FlxHeadlessFrontendFields on FlxHeadlessFrontend {
  id
  name
  url
  origin
  languages
  enabled
  isDefault
  revalidateUrl
  secretSet
  secretHint
  previewPath
}

fragment FlxHeadlessSettingsFields on FlxHeadlessSettings {
  frontends {
    ...FlxHeadlessFrontendFields
  }
  wpFront
  corsOrigins
  cmsUrl
  graphqlUrl
  graphqlSettingsUrl
  persistedOnly
  languagesActive
  languages {
    code
    name
    isDefault
  }
  deliveries {
    ...FlxHeadlessDeliveryFields
  }
}`},ac={id:`f695a9bea8b63c802b68bb7075934582ba79931367d4b507e7ab4bd291cc16fc`,name:`FlxHeadlessRevalidateTest`,kind:`mutation`,plugin:`flx-headless`,document:`mutation FlxHeadlessRevalidateTest($id: ID!) {
  flxHeadlessRevalidateTest(input: { id: $id }) {
    delivery {
      ...FlxHeadlessDeliveryFields
    }
    settings {
      ...FlxHeadlessSettingsFields
    }
    errors {
      code
      field
      message
    }
  }
}

fragment FlxHeadlessDeliveryFields on FlxHeadlessDelivery {
  time {
    iso
    label
  }
  frontendId
  frontendName
  event
  tags
  paths
  status
  ok
  message
  ms
}

fragment FlxHeadlessFrontendFields on FlxHeadlessFrontend {
  id
  name
  url
  origin
  languages
  enabled
  isDefault
  revalidateUrl
  secretSet
  secretHint
  previewPath
}

fragment FlxHeadlessSettingsFields on FlxHeadlessSettings {
  frontends {
    ...FlxHeadlessFrontendFields
  }
  wpFront
  corsOrigins
  cmsUrl
  graphqlUrl
  graphqlSettingsUrl
  persistedOnly
  languagesActive
  languages {
    code
    name
    isDefault
  }
  deliveries {
    ...FlxHeadlessDeliveryFields
  }
}`},oc={id:`3dc26a79e0ad9e5da64864fbd796bbccb9b155a8d691e9f5f081d46616455525`,name:`FlxHeadlessScreen`,kind:`query`,plugin:`flx-headless`,document:`query FlxHeadlessScreen {
  flxHeadlessSettings {
    ...FlxHeadlessSettingsFields
  }
}

fragment FlxHeadlessDeliveryFields on FlxHeadlessDelivery {
  time {
    iso
    label
  }
  frontendId
  frontendName
  event
  tags
  paths
  status
  ok
  message
  ms
}

fragment FlxHeadlessFrontendFields on FlxHeadlessFrontend {
  id
  name
  url
  origin
  languages
  enabled
  isDefault
  revalidateUrl
  secretSet
  secretHint
  previewPath
}

fragment FlxHeadlessSettingsFields on FlxHeadlessSettings {
  frontends {
    ...FlxHeadlessFrontendFields
  }
  wpFront
  corsOrigins
  cmsUrl
  graphqlUrl
  graphqlSettingsUrl
  persistedOnly
  languagesActive
  languages {
    code
    name
    isDefault
  }
  deliveries {
    ...FlxHeadlessDeliveryFields
  }
}`},sc={id:`ea296d990ec02d34bef8cca5aae3abbc722136477a3945bf33f120306abae343`,name:`FlxHeadlessWpFrontSet`,kind:`mutation`,plugin:`flx-headless`,document:`mutation FlxHeadlessWpFrontSet($mode: FlxHeadlessWpFront!) {
  flxHeadlessWpFrontSet(input: { mode: $mode }) {
    settings {
      ...FlxHeadlessSettingsFields
    }
    errors {
      code
      field
      message
    }
  }
}

fragment FlxHeadlessDeliveryFields on FlxHeadlessDelivery {
  time {
    iso
    label
  }
  frontendId
  frontendName
  event
  tags
  paths
  status
  ok
  message
  ms
}

fragment FlxHeadlessFrontendFields on FlxHeadlessFrontend {
  id
  name
  url
  origin
  languages
  enabled
  isDefault
  revalidateUrl
  secretSet
  secretHint
  previewPath
}

fragment FlxHeadlessSettingsFields on FlxHeadlessSettings {
  frontends {
    ...FlxHeadlessFrontendFields
  }
  wpFront
  corsOrigins
  cmsUrl
  graphqlUrl
  graphqlSettingsUrl
  persistedOnly
  languagesActive
  languages {
    code
    name
    isDefault
  }
  deliveries {
    ...FlxHeadlessDeliveryFields
  }
}`},cc={id:`14ae18c34134e93d807ec1e3d21907a4c002555d4d327011a6cbdd05c13743ab`,name:`FlxLanguageSettingsScreen`,kind:`query`,plugin:`flx-lang`,document:`query FlxLanguageSettingsScreen {
  flxLanguageSettings {
    ...FlxLanguageSettingsFields
  }
}

fragment FlxLanguageRow on FlxLanguage {
  code
  name
  locale
  flag
  active
  default
  address
  hreflang
}

fragment FlxLanguageSettingsFields on FlxLanguageSettings {
  defaultLanguage
  languages {
    ...FlxLanguageRow
  }
  postTypes
  fallback
  suggest
  suggestTo
  homeCountries
  switcher
  switcherPlace
  texts {
    lang
    key
    value
  }
  catalog {
    code
    name
    locale
    flag
  }
  postTypeChoices {
    name
    label
    selected
  }
  textFields {
    key
    label
    textarea
    placeholder
  }
  geo {
    country
    source
  }
  aiAvailable
}`},lc={id:`0da4e1f193deec851174ea768e4699d956a94e7670b172e44dafe5bf9f788a52`,name:`FlxLanguageSettingsUpdate`,kind:`mutation`,plugin:`flx-lang`,document:`mutation FlxLanguageSettingsUpdate($input: FlxLanguageSettingsUpdateInput!) {
  flxLanguageSettingsUpdate(input: $input) {
    settings {
      ...FlxLanguageSettingsFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxLanguageRow on FlxLanguage {
  code
  name
  locale
  flag
  active
  default
  address
  hreflang
}

fragment FlxLanguageSettingsFields on FlxLanguageSettings {
  defaultLanguage
  languages {
    ...FlxLanguageRow
  }
  postTypes
  fallback
  suggest
  suggestTo
  homeCountries
  switcher
  switcherPlace
  texts {
    lang
    key
    value
  }
  catalog {
    code
    name
    locale
    flag
  }
  postTypeChoices {
    name
    label
    selected
  }
  textFields {
    key
    label
    textarea
    placeholder
  }
  geo {
    country
    source
  }
  aiAvailable
}`},uc={id:`e32ab8f3ffde2d75ca17c849aa1f8c1ff4ea6dbafd7d6c56c69b1279d95e0f09`,name:`FlxLoginScreen`,kind:`query`,plugin:`flx-login`,document:`query FlxLoginScreen {
  flxLoginSettings {
    ...FlxLoginSettingsFields
  }
}

fragment FlxLoginProviderFields on FlxLoginProvider {
  id
  on
  clientId
  audiences
  redirectUri
  flow
  secretSet
  secretLocked
  links
  problem {
    time {
      iso
      label
    }
    message
  }
  lastTest {
    time {
      iso
      label
    }
    ok
    rows {
      ok
      message
    }
  }
}

fragment FlxLoginSettingsFields on FlxLoginSettings {
  google {
    ...FlxLoginProviderFields
  }
  apple {
    ...FlxLoginProviderFields
  }
  appleTeamId
  appleKeyId
  codeOn
  codeStaff
  register
  consent
  onWpLogin
  onWoocommerce
  deleteData
  siteRegisters
  woocommerce
  siteKitGoogle
}`},dc={id:`6f2dec46d0563bb1c9b4ad2bdc8131884b8cec62697a9ee09751a91ec53fdabf`,name:`FlxLoginSettingsUpdate`,kind:`mutation`,plugin:`flx-login`,document:`mutation FlxLoginSettingsUpdate($input: FlxLoginSettingsUpdateInput!) {
  flxLoginSettingsUpdate(input: $input) {
    settings {
      ...FlxLoginSettingsFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxLoginProviderFields on FlxLoginProvider {
  id
  on
  clientId
  audiences
  redirectUri
  flow
  secretSet
  secretLocked
  links
  problem {
    time {
      iso
      label
    }
    message
  }
  lastTest {
    time {
      iso
      label
    }
    ok
    rows {
      ok
      message
    }
  }
}

fragment FlxLoginSettingsFields on FlxLoginSettings {
  google {
    ...FlxLoginProviderFields
  }
  apple {
    ...FlxLoginProviderFields
  }
  appleTeamId
  appleKeyId
  codeOn
  codeStaff
  register
  consent
  onWpLogin
  onWoocommerce
  deleteData
  siteRegisters
  woocommerce
  siteKitGoogle
}`},fc={id:`f6e017ca3cc9b773cc3c962cd978e88be573bb81c0830b78c03424db0aef094f`,name:`FlxLoginTest`,kind:`mutation`,plugin:`flx-login`,document:`mutation FlxLoginTest($input: FlxLoginTestInput!) {
  flxLoginTest(input: $input) {
    settings {
      ...FlxLoginSettingsFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxLoginProviderFields on FlxLoginProvider {
  id
  on
  clientId
  audiences
  redirectUri
  flow
  secretSet
  secretLocked
  links
  problem {
    time {
      iso
      label
    }
    message
  }
  lastTest {
    time {
      iso
      label
    }
    ok
    rows {
      ok
      message
    }
  }
}

fragment FlxLoginSettingsFields on FlxLoginSettings {
  google {
    ...FlxLoginProviderFields
  }
  apple {
    ...FlxLoginProviderFields
  }
  appleTeamId
  appleKeyId
  codeOn
  codeStaff
  register
  consent
  onWpLogin
  onWoocommerce
  deleteData
  siteRegisters
  woocommerce
  siteKitGoogle
}`},pc={id:`bed1eefa3ee902dafe02b8bb7d832481dd4d3c82bb675f2110c7bf72ce2f3ee9`,name:`FlxMailBlockAdd`,kind:`mutation`,plugin:`flx-mail`,document:`mutation FlxMailBlockAdd($input: FlxMailBlockAddInput!) {
  flxMailBlockAdd(input: $input) {
    message
    errors {
      code
      message
      field
    }
  }
}`},mc={id:`486079a424eaf18efe09fca39c1c8190c97d07d5ac07cf8963bb9a3a3b50a34a`,name:`FlxMailBlocklist`,kind:`query`,plugin:`flx-mail`,document:`query FlxMailBlocklist($first: Int, $after: String, $type: FlxMailBlockKind, $channel: FlxMailChannel, $search: String) {
  flxMailFullBlocks
  flxMailBlocklist(
    first: $first
    after: $after
    type: $type
    channel: $channel
    search: $search
  ) {
    totalCount
    pageInfo {
      hasNextPage
      endCursor
    }
    nodes {
      id
      databaseId
      kind
      channel
      channelLabel
      recipient
      address
      email
      name
      personUrl
      chatUrl
      at {
        ...FlxMailDate
      }
      how
      reason
      said
      lastSent {
        logId
        text
        at {
          ...FlxMailDate
          short
        }
        campaignId
        campaign
        source
      }
    }
  }
}

fragment FlxMailDate on FlxDateTime {
  iso
  label
  relative
}`},hc={id:`068dfd88a7d3ed87a1f4fad88ead9231095275d9c443d3a0c37a7e7afb6ed62a`,name:`FlxMailBlockRemove`,kind:`mutation`,plugin:`flx-mail`,document:`mutation FlxMailBlockRemove($input: FlxMailBlockRemoveInput!) {
  flxMailBlockRemove(input: $input) {
    message
    errors {
      code
      message
      field
    }
  }
}`},gc={id:`ef1abee66a43d6412f3834d93fa83206c1720bd5dfb804b7a72f2e6bcda2c844`,name:`FlxMailCampaignCreate`,kind:`mutation`,plugin:`flx-mail`,document:`mutation FlxMailCampaignCreate($input: FlxMailCampaignCreateInput!) {
  flxMailCampaignCreate(input: $input) {
    campaign {
      ...FlxMailCampaign
    }
    message
    repeated
    errors {
      code
      message
      field
    }
  }
}

fragment FlxMailCampaign on FlxMailCampaign {
  databaseId
  name
  channel
  channelLabel
  status
  statusLabel
  total
  sent
  failed
  skipped
  createdAt {
    ...FlxMailDate
    short
  }
  paused
  canPause
  canResume
  wait
  eta {
    ...FlxMailDate
  }
}

fragment FlxMailDate on FlxDateTime {
  iso
  label
  relative
}`},_c={id:`bf4ff5436c9dad3d5ee44caf4cea59776461449dd4a553b62f8e223b5090709c`,name:`FlxMailCampaignNames`,kind:`query`,plugin:`flx-mail`,document:`query FlxMailCampaignNames($first: Int) {
  flxMailCampaigns(first: $first) {
    nodes {
      databaseId
      name
      status
      statusLabel
    }
  }
}`},vc={id:`258688f56d1aa52d7c146f9e0b9d29fffd4fa380a1a2d89eb4275c84b5427214`,name:`FlxMailCampaignPause`,kind:`mutation`,plugin:`flx-mail`,document:`mutation FlxMailCampaignPause($input: FlxMailCampaignPauseInput!) {
  flxMailCampaignPause(input: $input) {
    message
    campaign {
      ...FlxMailCampaign
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxMailCampaign on FlxMailCampaign {
  databaseId
  name
  channel
  channelLabel
  status
  statusLabel
  total
  sent
  failed
  skipped
  createdAt {
    ...FlxMailDate
    short
  }
  paused
  canPause
  canResume
  wait
  eta {
    ...FlxMailDate
  }
}

fragment FlxMailDate on FlxDateTime {
  iso
  label
  relative
}`},yc={id:`8116d56839d27bff4bb1c36465a77b5b1e8c0ea6d4cd97ce74d08652270541ef`,name:`FlxMailCampaignResume`,kind:`mutation`,plugin:`flx-mail`,document:`mutation FlxMailCampaignResume($input: FlxMailCampaignResumeInput!) {
  flxMailCampaignResume(input: $input) {
    message
    campaign {
      ...FlxMailCampaign
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxMailCampaign on FlxMailCampaign {
  databaseId
  name
  channel
  channelLabel
  status
  statusLabel
  total
  sent
  failed
  skipped
  createdAt {
    ...FlxMailDate
    short
  }
  paused
  canPause
  canResume
  wait
  eta {
    ...FlxMailDate
  }
}

fragment FlxMailDate on FlxDateTime {
  iso
  label
  relative
}`},bc={id:`506bd0df6aa7cb1a93b82370c3617890049e2f0281a9701f222bce45d3edadb0`,name:`FlxMailCampaigns`,kind:`query`,plugin:`flx-mail`,document:`query FlxMailCampaigns($first: Int, $after: String) {
  flxMailCampaigns(first: $first, after: $after) {
    totalCount
    pageInfo {
      hasNextPage
      endCursor
    }
    nodes {
      ...FlxMailCampaign
      engagement {
        delivered
        read
        replied
        optout
      }
    }
  }
}

fragment FlxMailCampaign on FlxMailCampaign {
  databaseId
  name
  channel
  channelLabel
  status
  statusLabel
  total
  sent
  failed
  skipped
  createdAt {
    ...FlxMailDate
    short
  }
  paused
  canPause
  canResume
  wait
  eta {
    ...FlxMailDate
  }
}

fragment FlxMailDate on FlxDateTime {
  iso
  label
  relative
}`},xc={id:`9bd0e41c373b5a087ab6188932c90576a74d0f02ae577383779118845c313141`,name:`FlxMailCampaignStop`,kind:`mutation`,plugin:`flx-mail`,document:`mutation FlxMailCampaignStop($input: FlxMailCampaignStopInput!) {
  flxMailCampaignStop(input: $input) {
    message
    campaign {
      ...FlxMailCampaign
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxMailCampaign on FlxMailCampaign {
  databaseId
  name
  channel
  channelLabel
  status
  statusLabel
  total
  sent
  failed
  skipped
  createdAt {
    ...FlxMailDate
    short
  }
  paused
  canPause
  canResume
  wait
  eta {
    ...FlxMailDate
  }
}

fragment FlxMailDate on FlxDateTime {
  iso
  label
  relative
}`},Sc={id:`9eb8d8ea709f4ee33092416812bd2fb6fc05e7c0f2e58c46d4abc84f7cb144f2`,name:`FlxMailConnectionDefault`,kind:`mutation`,plugin:`flx-mail`,document:`mutation FlxMailConnectionDefault($input: FlxMailConnectionDefaultInput!) {
  flxMailConnectionDefault(input: $input) {
    message
    errors {
      code
      message
      field
    }
  }
}`},Cc={id:`d142597eac83035b7aad8f970f3915065822537db112a235b68493eaf2431297`,name:`FlxMailConnectionDelete`,kind:`mutation`,plugin:`flx-mail`,document:`mutation FlxMailConnectionDelete($input: FlxMailConnectionDeleteInput!) {
  flxMailConnectionDelete(input: $input) {
    message
    errors {
      code
      message
      field
    }
  }
}`},wc={id:`b8faf722223e2c58145dca4ed89442b0e7987a1a8fa614dbf4db11534b1c0b88`,name:`FlxMailConnections`,kind:`query`,plugin:`flx-mail`,document:`query FlxMailConnections {
  flxMailConnections {
    certificates
    siteName
    sampleImage
    sampleAudio
    items {
      databaseId
      name
      type
      channel
      active
      isDefault
      origin
      host
      state
      stateLabel
      detail
      testOk
      testError
      appSecretMissing
      noInstance
      scenarios
      config
      secrets
      deleteNotice
      deleteOptions {
        name
        label
      }
    }
    types {
      type
      channel
      label
      name
      desc
      help
      evo
      countAll
      countOn
      fields {
        key
        type
        label
        help
        required
        default
        placeholder
        options {
          value
          label
        }
      }
    }
  }
}`},Tc={id:`ce57a1bd99f79ce9c2df048cc918610f63ff5c1fab48ee92af57702ff1cabd64`,name:`FlxMailConnectionSave`,kind:`mutation`,plugin:`flx-mail`,document:`mutation FlxMailConnectionSave($input: FlxMailConnectionSaveInput!) {
  flxMailConnectionSave(input: $input) {
    id
    message
    next
    number
    errors {
      code
      message
      field
    }
  }
}`},Ec={id:`1ce4331d4be7f6da93d3460e77ec431bfc979fe3b0dede869c7ff9d6141038b2`,name:`FlxMailDnsCheck`,kind:`mutation`,plugin:`flx-mail`,document:`mutation FlxMailDnsCheck($input: FlxMailDnsCheckInput!) {
  flxMailDnsCheck(input: $input) {
    dns {
      domain
      spf
      dmarc
      mx
      error
      checkedAt {
        ...FlxMailDate
      }
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxMailDate on FlxDateTime {
  iso
  label
  relative
}`},Dc={id:`fbc4aa2c73a25d5c64eb34c1e5033c6e3075a4b7cac3499af5e1c2714ffbd5b9`,name:`FlxMailDraft`,kind:`query`,plugin:`flx-mail`,document:`query FlxMailDraft($id: Int!) {
  flxMailDraft(id: $id) {
    ...FlxMailDraft
  }
}

fragment FlxMailDraft on FlxMailDraft {
  databaseId
  mode
  to
  cc
  subject
  body
  layout
  status
  statusLabel
  ai
  note
  error
  date
  origin {
    databaseId
    subject
    from
  }
}`},Oc={id:`5a796b25aa4f1a5bae5df3c7705e5a57972757940cb3d5c5b1a6ae3fa1e28662`,name:`FlxMailDraftAi`,kind:`mutation`,plugin:`flx-mail`,document:`mutation FlxMailDraftAi($input: FlxMailDraftAiInput!) {
  flxMailDraftAi(input: $input) {
    draft {
      ...FlxMailDraft
    }
    status {
      ...FlxMailMailboxStatus
    }
    errors {
      field
      message
      code
    }
  }
}

fragment FlxMailDate on FlxDateTime {
  iso
  label
  relative
}

fragment FlxMailDraft on FlxMailDraft {
  databaseId
  mode
  to
  cc
  subject
  body
  layout
  status
  statusLabel
  ai
  note
  error
  date
  origin {
    databaseId
    subject
    from
  }
}

fragment FlxMailMailboxStatus on FlxMailMailboxStatus {
  enabled
  unread
  review
  drafts
  lastSyncAt {
    ...FlxMailDate
  }
  error
  more
  ai
  address
}`},kc={id:`3a4dc704697eed6fff8c483fd71314a137331930c657c68b4425331f570308da`,name:`FlxMailDraftCreate`,kind:`mutation`,plugin:`flx-mail`,document:`mutation FlxMailDraftCreate($input: FlxMailDraftCreateInput!) {
  flxMailDraftCreate(input: $input) {
    draft {
      ...FlxMailDraft
    }
    status {
      ...FlxMailMailboxStatus
    }
    errors {
      field
      message
      code
    }
  }
}

fragment FlxMailDate on FlxDateTime {
  iso
  label
  relative
}

fragment FlxMailDraft on FlxMailDraft {
  databaseId
  mode
  to
  cc
  subject
  body
  layout
  status
  statusLabel
  ai
  note
  error
  date
  origin {
    databaseId
    subject
    from
  }
}

fragment FlxMailMailboxStatus on FlxMailMailboxStatus {
  enabled
  unread
  review
  drafts
  lastSyncAt {
    ...FlxMailDate
  }
  error
  more
  ai
  address
}`},Ac={id:`ef4ea80c25fbb0e51bce920cec417dc0c5178b40ae00c1b92fe244c727e3bbf4`,name:`FlxMailDraftDelete`,kind:`mutation`,plugin:`flx-mail`,document:`mutation FlxMailDraftDelete($input: FlxMailDraftDeleteInput!) {
  flxMailDraftDelete(input: $input) {
    status {
      ...FlxMailMailboxStatus
    }
    errors {
      field
      message
      code
    }
  }
}

fragment FlxMailDate on FlxDateTime {
  iso
  label
  relative
}

fragment FlxMailMailboxStatus on FlxMailMailboxStatus {
  enabled
  unread
  review
  drafts
  lastSyncAt {
    ...FlxMailDate
  }
  error
  more
  ai
  address
}`},jc={id:`391cc9095fc0820c1e8d48d7c04abf72f722c71224fbe16723e72fcbe73f1b0b`,name:`FlxMailDraftPreview`,kind:`mutation`,plugin:`flx-mail`,document:`mutation FlxMailDraftPreview($input: FlxMailDraftPreviewInput!) {
  flxMailDraftPreview(input: $input) {
    html
    errors {
      field
      message
      code
    }
  }
}`},Mc={id:`c064705e351fe8d19ac340d1d7adb8ee05ef0a9398aff443f5fdea66221bad1f`,name:`FlxMailDrafts`,kind:`query`,plugin:`flx-mail`,document:`query FlxMailDrafts($status: FlxMailDraftStatus, $first: Int, $after: String) {
  flxMailDrafts(status: $status, first: $first, after: $after) {
    totalCount
    pageInfo {
      hasNextPage
      endCursor
    }
    nodes {
      databaseId
      to
      subject
      status
      statusLabel
      ai
      error
      at {
        ...FlxMailDate
      }
      date
    }
  }
}

fragment FlxMailDate on FlxDateTime {
  iso
  label
  relative
}`},Nc={id:`b9508697bb2d59d47e2effe127972f8b90e5bdbc71ce6441de5d0d4078c5dae9`,name:`FlxMailDraftSave`,kind:`mutation`,plugin:`flx-mail`,document:`mutation FlxMailDraftSave($input: FlxMailDraftSaveInput!) {
  flxMailDraftSave(input: $input) {
    draft {
      ...FlxMailDraft
    }
    errors {
      field
      message
      code
    }
  }
}

fragment FlxMailDraft on FlxMailDraft {
  databaseId
  mode
  to
  cc
  subject
  body
  layout
  status
  statusLabel
  ai
  note
  error
  date
  origin {
    databaseId
    subject
    from
  }
}`},Pc={id:`fc0ddf853d6d213b37e5a1b9d0c689f85dd08d4f3e5d368cbe94a0c41ac124c8`,name:`FlxMailDraftSend`,kind:`mutation`,plugin:`flx-mail`,document:`mutation FlxMailDraftSend($input: FlxMailDraftSendInput!) {
  flxMailDraftSend(input: $input) {
    mailId
    status {
      ...FlxMailMailboxStatus
    }
    errors {
      field
      message
      code
    }
  }
}

fragment FlxMailDate on FlxDateTime {
  iso
  label
  relative
}

fragment FlxMailMailboxStatus on FlxMailMailboxStatus {
  enabled
  unread
  review
  drafts
  lastSyncAt {
    ...FlxMailDate
  }
  error
  more
  ai
  address
}`},Fc={id:`e49af879fc11a0d4a247ebe046154feec4d3dbc3d5569b8a0c55a3bee3e94573`,name:`FlxMailImapTest`,kind:`mutation`,plugin:`flx-mail`,document:`mutation FlxMailImapTest($input: FlxMailImapTestInput!) {
  flxMailImapTest(input: $input) {
    ok
    message
    errors {
      code
      message
      field
    }
  }
}`},Ic={id:`8f51f5a8a1f75d64c4b659996fa7dfe77d0337e6e9f858dae794f694b7f40d76`,name:`FlxMailLayoutDelete`,kind:`mutation`,plugin:`flx-mail`,document:`mutation FlxMailLayoutDelete($input: FlxMailLayoutDeleteInput!) {
  flxMailLayoutDelete(input: $input) {
    errors {
      field
      message
      code
    }
  }
}`},Lc={id:`617643c49204bee85d54892ba854a1702aa896dddb316aac4d99ea78979012f3`,name:`FlxMailLayouts`,kind:`query`,plugin:`flx-mail`,document:`query FlxMailLayouts($first: Int, $after: String) {
  flxMailLayouts(first: $first, after: $after) {
    totalCount
    pageInfo {
      hasNextPage
      endCursor
    }
    nodes {
      ...FlxMailLayout
    }
  }
}

fragment FlxMailLayout on FlxMailLayout {
  id
  name
  description
  base
  builtin
  partnerName
  partnerLogo
  partnerUrl
  accent
  heading
  subject
  body
}`},Rc={id:`68c9efc102e98ed9d81d3bd37258b72681786b2965eedb21526883392925d5fd`,name:`FlxMailLayoutSave`,kind:`mutation`,plugin:`flx-mail`,document:`mutation FlxMailLayoutSave($input: FlxMailLayoutSaveInput!) {
  flxMailLayoutSave(input: $input) {
    layout {
      ...FlxMailLayout
    }
    errors {
      field
      message
      code
    }
  }
}

fragment FlxMailLayout on FlxMailLayout {
  id
  name
  description
  base
  builtin
  partnerName
  partnerLogo
  partnerUrl
  accent
  heading
  subject
  body
}`},zc={id:`3c6db1a588604b342abaf2d2fe31310841d027478cd0b10fcd0b097421f036ae`,name:`FlxMailLog`,kind:`query`,plugin:`flx-mail`,document:`query FlxMailLog($id: Int!) {
  flxMailLog(id: $id) {
    ...FlxMailLog
  }
}

fragment FlxMailDate on FlxDateTime {
  iso
  label
  relative
}

fragment FlxMailLog on FlxMailLog {
  ...FlxMailLogRow
  body
}

fragment FlxMailLogRow on FlxMailLog {
  databaseId
  createdAt {
    ...FlxMailDate
    short
  }
  channel
  channelLabel
  template
  templateLabel
  recipient
  subject
  status
  error
  sender
  campaignId
  person {
    id
    name
    email
  }
}`},Bc={id:`fa7bfed9d1798c4423d7e873ff3aa776fe3c01711486554c8358cc6cf522bab6`,name:`FlxMailLogs`,kind:`query`,plugin:`flx-mail`,document:`query FlxMailLogs($first: Int, $after: String, $status: String, $channel: String, $template: String, $campaign: Int, $search: String) {
  flxMailLogs(
    first: $first
    after: $after
    status: $status
    channel: $channel
    template: $template
    campaign: $campaign
    search: $search
  ) {
    totalCount
    pageInfo {
      hasNextPage
      endCursor
    }
    nodes {
      ...FlxMailLogRow
    }
  }
}

fragment FlxMailDate on FlxDateTime {
  iso
  label
  relative
}

fragment FlxMailLogRow on FlxMailLog {
  databaseId
  createdAt {
    ...FlxMailDate
    short
  }
  channel
  channelLabel
  template
  templateLabel
  recipient
  subject
  status
  error
  sender
  campaignId
  person {
    id
    name
    email
  }
}`},Vc={id:`e27b386e3df8a7f0f9f1bc49117400e75b6948284d2a74f009d5f37c9ea93d4d`,name:`FlxMailMailbox`,kind:`query`,plugin:`flx-mail`,document:`query FlxMailMailbox($folder: FlxMailMailboxFolder, $search: String, $system: Boolean, $unread: Boolean, $first: Int, $after: String) {
  flxMailMailbox(
    folder: $folder
    search: $search
    system: $system
    unread: $unread
    first: $first
    after: $after
  ) {
    totalCount
    pageInfo {
      hasNextPage
      endCursor
    }
    nodes {
      ...FlxMailMailboxMessage
    }
  }
}

fragment FlxMailDate on FlxDateTime {
  iso
  label
  relative
}

fragment FlxMailMailboxMessage on FlxMailMailboxMessage {
  databaseId
  folder
  imported
  from
  fromName
  fromEmail
  to
  subject
  snippet
  at {
    ...FlxMailDate
  }
  date
  read
  starred
  system
  replied
  files
}`},Hc={id:`54f92d6a40815195937e0f97d8958726dbddff4041e5b1f688a4f56e8f701043`,name:`FlxMailMailboxMark`,kind:`mutation`,plugin:`flx-mail`,document:`mutation FlxMailMailboxMark($input: FlxMailMailboxMarkInput!) {
  flxMailMailboxMark(input: $input) {
    count
    status {
      ...FlxMailMailboxStatus
    }
    errors {
      field
      message
      code
    }
  }
}

fragment FlxMailDate on FlxDateTime {
  iso
  label
  relative
}

fragment FlxMailMailboxStatus on FlxMailMailboxStatus {
  enabled
  unread
  review
  drafts
  lastSyncAt {
    ...FlxMailDate
  }
  error
  more
  ai
  address
}`},Uc={id:`89d26486556d68acd9434bdc3df8558288b1123f082aa40101fa49f67cecc149`,name:`FlxMailMailboxMessage`,kind:`query`,plugin:`flx-mail`,document:`query FlxMailMailboxMessage($id: Int!) {
  flxMailMailboxMessage(id: $id) {
    message {
      ...FlxMailMailboxMessage
    }
    cc
    replyTo
    html
    files {
      name
      size
      type
      url
    }
    thread {
      ...FlxMailMailboxMessage
    }
    logUrl
  }
}

fragment FlxMailDate on FlxDateTime {
  iso
  label
  relative
}

fragment FlxMailMailboxMessage on FlxMailMailboxMessage {
  databaseId
  folder
  imported
  from
  fromName
  fromEmail
  to
  subject
  snippet
  at {
    ...FlxMailDate
  }
  date
  read
  starred
  system
  replied
  files
}`},Wc={id:`79331712d44dc39dd7600220fe0809f0cf498baad6e62d0e38b0f4686276d74c`,name:`FlxMailMailboxReply`,kind:`mutation`,plugin:`flx-mail`,document:`mutation FlxMailMailboxReply($input: FlxMailMailboxReplyInput!) {
  flxMailMailboxReply(input: $input) {
    draft {
      ...FlxMailDraft
    }
    status {
      ...FlxMailMailboxStatus
    }
    errors {
      field
      message
      code
    }
  }
}

fragment FlxMailDate on FlxDateTime {
  iso
  label
  relative
}

fragment FlxMailDraft on FlxMailDraft {
  databaseId
  mode
  to
  cc
  subject
  body
  layout
  status
  statusLabel
  ai
  note
  error
  date
  origin {
    databaseId
    subject
    from
  }
}

fragment FlxMailMailboxStatus on FlxMailMailboxStatus {
  enabled
  unread
  review
  drafts
  lastSyncAt {
    ...FlxMailDate
  }
  error
  more
  ai
  address
}`},Gc={id:`4579eec63bbd74cadeb8b1076bed0e7477e7b85420dd0ffc14c6dd1ecc1a1638`,name:`FlxMailMailboxStatus`,kind:`query`,plugin:`flx-mail`,document:`query FlxMailMailboxStatus {
  flxMailMailboxStatus {
    ...FlxMailMailboxStatus
  }
}

fragment FlxMailDate on FlxDateTime {
  iso
  label
  relative
}

fragment FlxMailMailboxStatus on FlxMailMailboxStatus {
  enabled
  unread
  review
  drafts
  lastSyncAt {
    ...FlxMailDate
  }
  error
  more
  ai
  address
}`},Kc={id:`edd14c109d0c0ab0a2b8c20537cf152ca4f38ee6bfa36e59725ff53697324ec3`,name:`FlxMailMailboxSync`,kind:`mutation`,plugin:`flx-mail`,document:`mutation FlxMailMailboxSync($input: FlxMailMailboxSyncInput!) {
  flxMailMailboxSync(input: $input) {
    added
    more
    error
    status {
      ...FlxMailMailboxStatus
    }
    errors {
      field
      message
      code
    }
  }
}

fragment FlxMailDate on FlxDateTime {
  iso
  label
  relative
}

fragment FlxMailMailboxStatus on FlxMailMailboxStatus {
  enabled
  unread
  review
  drafts
  lastSyncAt {
    ...FlxMailDate
  }
  error
  more
  ai
  address
}`},qc={id:`5206e133773bc1607404e7d8e8e4b92b0379248a291e004f4fc7ed300d213f21`,name:`FlxMailMediaAdd`,kind:`mutation`,plugin:`flx-mail`,document:`mutation FlxMailMediaAdd($input: FlxMailMediaAddInput!) {
  flxMailMediaAdd(input: $input) {
    url
    errors {
      code
      message
      field
    }
  }
}`},Jc={id:`448033aa3aea36d8205bbf1d58117771d32e6d18a430b26ba10333a7f29aba9e`,name:`FlxMailNetgsmCancel`,kind:`mutation`,plugin:`flx-mail`,document:`mutation FlxMailNetgsmCancel($input: FlxMailNetgsmCancelInput!) {
  flxMailNetgsmCancel(input: $input) {
    message
    errors {
      code
      message
      field
    }
  }
}`},Yc={id:`1eddf7e4e12ad7b96931c767036cfa6550f2b909ad30557f052c5cf7d2d8b086`,name:`FlxMailNetgsmReport`,kind:`mutation`,plugin:`flx-mail`,document:`mutation FlxMailNetgsmReport($input: FlxMailNetgsmReportInput!) {
  flxMailNetgsmReport(input: $input) {
    message
    errors {
      code
      message
      field
    }
  }
}`},Xc={id:`fa839f5af853f72567c886c19576aee2cdf6c456188acc4d5f7abc3188679149`,name:`FlxMailOptoutAdd`,kind:`mutation`,plugin:`flx-mail`,document:`mutation FlxMailOptoutAdd($input: FlxMailOptoutAddInput!) {
  flxMailOptoutAdd(input: $input) {
    added
    message
    errors {
      code
      message
      field
    }
  }
}`},Zc={id:`b54d394497ac52dee08847997f88def9d07011228fa254903251bd4529ef43f7`,name:`FlxMailOptoutRemove`,kind:`mutation`,plugin:`flx-mail`,document:`mutation FlxMailOptoutRemove($input: FlxMailOptoutRemoveInput!) {
  flxMailOptoutRemove(input: $input) {
    message
    errors {
      code
      message
      field
    }
  }
}`},Qc={id:`d3baa5bbf327db24cdffd70af93e04ad01819c4e5a589a188651793371772a6c`,name:`FlxMailPreview`,kind:`mutation`,plugin:`flx-mail`,document:`mutation FlxMailPreview($input: FlxMailPreviewInput!) {
  flxMailPreview(input: $input) {
    preview {
      subject
      html
    }
    errors {
      code
      message
      field
    }
  }
}`},$c={id:`57b00a47d079efe80b45d82cecc97c57e5e6c022a7a0dd8ad8cba85bae2c12a5`,name:`FlxMailPreviewPdf`,kind:`mutation`,plugin:`flx-mail`,document:`mutation FlxMailPreviewPdf($input: FlxMailPreviewPdfInput!) {
  flxMailPreviewPdf(input: $input) {
    pdf {
      name
      data
    }
    errors {
      code
      message
      field
    }
  }
}`},el={id:`1609996561d9f28193a5e36373df7fb76e1235effeec8602337b2662ad08a283`,name:`FlxMailQueue`,kind:`query`,plugin:`flx-mail`,document:`query FlxMailQueue($campaign: Int, $first: Int, $after: String) {
  flxMailQueue(campaign: $campaign, first: $first, after: $after) {
    campaign {
      ...FlxMailCampaign
    }
    counts {
      status
      label
      count
    }
    rows {
      totalCount
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        databaseId
        recipient
        name
        channel
        channelLabel
        status
        statusLabel
        attempts
        jobId
        error
        at {
          ...FlxMailDate
        }
      }
    }
    batches {
      token
      jobId
      checkedAt {
        ...FlxMailDate
      }
      error
      canReport
      canCancel
    }
    events {
      at {
        ...FlxMailDate
      }
      event
      detail
    }
    worker
  }
}

fragment FlxMailCampaign on FlxMailCampaign {
  databaseId
  name
  channel
  channelLabel
  status
  statusLabel
  total
  sent
  failed
  skipped
  createdAt {
    ...FlxMailDate
    short
  }
  paused
  canPause
  canResume
  wait
  eta {
    ...FlxMailDate
  }
}

fragment FlxMailDate on FlxDateTime {
  iso
  label
  relative
}`},tl={id:`03590659e5539073a0c62942bbac7469149899fa62833f73e351a073efb48296`,name:`FlxMailQueueRun`,kind:`mutation`,plugin:`flx-mail`,document:`mutation FlxMailQueueRun($input: FlxMailQueueRunInput!) {
  flxMailQueueRun(input: $input) {
    processed
    sent
    failed
    left
    deferred
    pausedUntil {
      ...FlxMailDate
    }
    pausedText
    errors {
      code
      message
      field
    }
  }
}

fragment FlxMailDate on FlxDateTime {
  iso
  label
  relative
}`},nl={id:`a4b8ab51b83e7fa4d3ae7e9873f0308d0346e76c596130a77b4fbc81e0b8ee04`,name:`FlxMailRecipientsPreview`,kind:`mutation`,plugin:`flx-mail`,document:`mutation FlxMailRecipientsPreview($input: FlxMailRecipientsPreviewInput!) {
  flxMailRecipientsPreview(input: $input) {
    recipients {
      count
      sample {
        to
        name
      }
      why
      quotaNote
    }
    errors {
      code
      message
      field
    }
  }
}`},rl={id:`591a6b3999ad2218240d33d654818a0e03ebe1f7612d790fa8d8504cfdbb2b69`,name:`FlxMailSendForm`,kind:`query`,plugin:`flx-mail`,document:`query FlxMailSendForm {
  flxMailSendForm {
    channels {
      channel
      label
      connected
    }
    sources {
      key
      label
    }
    connections {
      databaseId
      channel
      name
      type
      isDefault
      header
      turkish
      iys
      state
      number
      profile
    }
    senderInfo
    senderNoreply
    siteName
    siteUrl
    optoutWhatsapp
    optoutSms
    now
    utcOffset
    timezone
  }
}`},il={id:`51a8356f296316f4ce1193dc423239ea46bbd9b43a32185964f32b86b869678c`,name:`FlxMailSettings`,kind:`query`,plugin:`flx-mail`,document:`query FlxMailSettings {
  flxMailSettings {
    ...FlxMailSettings
  }
}

fragment FlxMailDate on FlxDateTime {
  iso
  label
  relative
}

fragment FlxMailSecret on FlxMailSecret {
  set
  mask
  fromConfig
}

fragment FlxMailSettings on FlxMailSettings {
  fromName
  fromEmail
  noreplyName
  noreplyEmail
  replyTo
  forceFrom
  setSender
  mailer
  smtpHost
  smtpPort
  smtpSecure
  smtpAuthentication
  smtpUser
  smtpNoreplyUser
  smtpPassword {
    ...FlxMailSecret
  }
  smtpNoreplyPassword {
    ...FlxMailSecret
  }
  mailboxEnabled
  imapHost
  imapPort
  imapSecure
  imapUser
  imapPassword {
    ...FlxMailSecret
  }
  mailboxDays
  mailboxKeepDays
  mailboxSignature
  wrapPlain
  wrapHtml
  emailImagesFix
  embedImages
  footerArt
  logo
  logoWhite
  logoWidth
  colorPrimary
  colorDark
  colorBg
  colorText
  colorAccent
  orgName
  tagline
  address
  phone
  contactEmail
  website
  social {
    network
    url
  }
  footerNote
  socialBlockCore
  socialBlockWc
  socialVerified
  logEnabled
  logBody
  logDays
  bulkPerRun
  bulkUnsubscribe
  optoutEnabled
  optoutFooterWa
  optoutFooterSms
  optoutText
  optoutKeywords
  optinKeywords
  optoutReply
  optinReply
  limitDaily
  limitRecipients
  limitReserve
  limitSizeMb
  limitAttachMb
  limitStorageGb
  limitMailboxEmails
  limitAliases
  limitForwarders
  unsubscribedCount
  optoutWhatsappCount
  optoutSmsCount
  wooActive
  lastTest {
    ok
    to
    error
    at {
      ...FlxMailDate
      short
    }
  }
  wcBranded {
    ...FlxMailDate
    short
  }
  otherSmtpPlugin
  smtpAccountNotes {
    mailbox
    level
    text
  }
  activeSocialPlugins
  quota {
    mailbox
    type
    used
    limit
    left
    percent
    next {
      ...FlxMailDate
      short
    }
  }
  quotaFullDays
  optoutDefaults {
    text
    keywords
    optinKeywords
    reply
    optinReply
  }
  dns {
    domain
    spf
    dmarc
    mx
    error
    checkedAt {
      ...FlxMailDate
    }
  }
  footerArts {
    key
    label
    image
  }
  socialNetworks {
    key
    label
  }
  themeColors {
    primary
    dark
    bg
    text
    accent
  }
}`},al={id:`82e9da0ee8a4c3ed70ddaccac68bdc58431b53551680b15e81baf0d751f62ec0`,name:`FlxMailSettingsUpdate`,kind:`mutation`,plugin:`flx-mail`,document:`mutation FlxMailSettingsUpdate($input: FlxMailSettingsUpdateInput!) {
  flxMailSettingsUpdate(input: $input) {
    settings {
      ...FlxMailSettings
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxMailDate on FlxDateTime {
  iso
  label
  relative
}

fragment FlxMailSecret on FlxMailSecret {
  set
  mask
  fromConfig
}

fragment FlxMailSettings on FlxMailSettings {
  fromName
  fromEmail
  noreplyName
  noreplyEmail
  replyTo
  forceFrom
  setSender
  mailer
  smtpHost
  smtpPort
  smtpSecure
  smtpAuthentication
  smtpUser
  smtpNoreplyUser
  smtpPassword {
    ...FlxMailSecret
  }
  smtpNoreplyPassword {
    ...FlxMailSecret
  }
  mailboxEnabled
  imapHost
  imapPort
  imapSecure
  imapUser
  imapPassword {
    ...FlxMailSecret
  }
  mailboxDays
  mailboxKeepDays
  mailboxSignature
  wrapPlain
  wrapHtml
  emailImagesFix
  embedImages
  footerArt
  logo
  logoWhite
  logoWidth
  colorPrimary
  colorDark
  colorBg
  colorText
  colorAccent
  orgName
  tagline
  address
  phone
  contactEmail
  website
  social {
    network
    url
  }
  footerNote
  socialBlockCore
  socialBlockWc
  socialVerified
  logEnabled
  logBody
  logDays
  bulkPerRun
  bulkUnsubscribe
  optoutEnabled
  optoutFooterWa
  optoutFooterSms
  optoutText
  optoutKeywords
  optinKeywords
  optoutReply
  optinReply
  limitDaily
  limitRecipients
  limitReserve
  limitSizeMb
  limitAttachMb
  limitStorageGb
  limitMailboxEmails
  limitAliases
  limitForwarders
  unsubscribedCount
  optoutWhatsappCount
  optoutSmsCount
  wooActive
  lastTest {
    ok
    to
    error
    at {
      ...FlxMailDate
      short
    }
  }
  wcBranded {
    ...FlxMailDate
    short
  }
  otherSmtpPlugin
  smtpAccountNotes {
    mailbox
    level
    text
  }
  activeSocialPlugins
  quota {
    mailbox
    type
    used
    limit
    left
    percent
    next {
      ...FlxMailDate
      short
    }
  }
  quotaFullDays
  optoutDefaults {
    text
    keywords
    optinKeywords
    reply
    optinReply
  }
  dns {
    domain
    spf
    dmarc
    mx
    error
    checkedAt {
      ...FlxMailDate
    }
  }
  footerArts {
    key
    label
    image
  }
  socialNetworks {
    key
    label
  }
  themeColors {
    primary
    dark
    bg
    text
    accent
  }
}`},ol={id:`b6fbe6d14fe6e4b74bd2ee73aa3982a3f07779306f103433ed90eea30bb1653c`,name:`FlxMailSystemChecks`,kind:`query`,plugin:`flx-mail`,document:`query FlxMailSystemChecks {
  flxMailSystemChecks {
    id
    source
    group
    groupLabel
    label
    status
    message
    actionUrl
    actionLabel
  }
}`},sl={id:`5cc0d97ffd52959ce1f2009c5d57764a9b753ca572d2d337e94833f242f8141c`,name:`FlxMailTemplate`,kind:`query`,plugin:`flx-mail`,document:`query FlxMailTemplate($key: ID!) {
  flxMailTemplate(key: $key) {
    ...FlxMailTemplate
  }
}

fragment FlxMailTemplate on FlxMailTemplate {
  key
  label
  group
  description
  audience
  enabled
  canDisable
  sender
  editable
  kind
  wooUrl
  lastSubject
  senderInfo
  senderNoreply
  subject
  heading
  body
  buttonText
  buttonUrl
  wrap
  vars {
    name
    description
  }
}`},cl={id:`0a21604144f35ad0c0e34bd33255b7f594cb283fc180efb1628ef8cc0ca848f9`,name:`FlxMailTemplateReset`,kind:`mutation`,plugin:`flx-mail`,document:`mutation FlxMailTemplateReset($input: FlxMailTemplateResetInput!) {
  flxMailTemplateReset(input: $input) {
    template {
      ...FlxMailTemplate
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxMailTemplate on FlxMailTemplate {
  key
  label
  group
  description
  audience
  enabled
  canDisable
  sender
  editable
  kind
  wooUrl
  lastSubject
  senderInfo
  senderNoreply
  subject
  heading
  body
  buttonText
  buttonUrl
  wrap
  vars {
    name
    description
  }
}`},ll={id:`65c8ca2d6f5598d1da3c1c058e2f9d00b541e2ccbd341090af8e5526b7f89172`,name:`FlxMailTemplates`,kind:`query`,plugin:`flx-mail`,document:`query FlxMailTemplates($search: String, $first: Int, $after: String) {
  flxMailTemplates(search: $search, first: $first, after: $after) {
    totalCount
    pageInfo {
      hasNextPage
      endCursor
    }
    nodes {
      ...FlxMailTemplate
    }
  }
  flxMailLogStats {
    sent
    failed
    blocked
    senderName
    senderEmail
    method
  }
}

fragment FlxMailTemplate on FlxMailTemplate {
  key
  label
  group
  description
  audience
  enabled
  canDisable
  sender
  editable
  kind
  wooUrl
  lastSubject
  senderInfo
  senderNoreply
  subject
  heading
  body
  buttonText
  buttonUrl
  wrap
  vars {
    name
    description
  }
}`},ul={id:`ff95c58a851387b657af669a913f058c68edccadc9c2aba301279f5dec8f7e75`,name:`FlxMailTemplateUpdate`,kind:`mutation`,plugin:`flx-mail`,document:`mutation FlxMailTemplateUpdate($input: FlxMailTemplateUpdateInput!) {
  flxMailTemplateUpdate(input: $input) {
    template {
      ...FlxMailTemplate
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxMailTemplate on FlxMailTemplate {
  key
  label
  group
  description
  audience
  enabled
  canDisable
  sender
  editable
  kind
  wooUrl
  lastSubject
  senderInfo
  senderNoreply
  subject
  heading
  body
  buttonText
  buttonUrl
  wrap
  vars {
    name
    description
  }
}`},dl={id:`94d7d587091b6a89590d5e89ef358dfc2481f1c8c52b758eb8a8362186157503`,name:`FlxMailTestSend`,kind:`mutation`,plugin:`flx-mail`,document:`mutation FlxMailTestSend($input: FlxMailTestSendInput!) {
  flxMailTestSend(input: $input) {
    ok
    to
    error
    at {
      ...FlxMailDate
      short
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxMailDate on FlxDateTime {
  iso
  label
  relative
}`},fl={id:`3a3ff9ea87ab36cc115dbb9b869c79976333212d5584b9c6745dceeb4b2bf5e1`,name:`FlxMailWcBrandApply`,kind:`mutation`,plugin:`flx-mail`,document:`mutation FlxMailWcBrandApply($input: FlxMailWcBrandApplyInput!) {
  flxMailWcBrandApply(input: $input) {
    wcBranded {
      ...FlxMailDate
      short
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxMailDate on FlxDateTime {
  iso
  label
  relative
}`},pl={id:`504eca27ee353977c48ce0618ffb7013276d9ded351f315b8283c59c7f880eed`,name:`FlxMigrateCancel`,kind:`mutation`,plugin:`flx-migrate`,document:`mutation FlxMigrateCancel {
  flxMigrateCancel(input: {  }) {
    run {
      ...FlxMigrateRunFields
      ...FlxMigrateLogFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxMigrateLogFields on FlxMigrateRun {
  log {
    at {
      iso
      timestamp
      label
    }
    level
    text
  }
}

fragment FlxMigrateRunFields on FlxMigrateRun {
  id
  job
  title
  dry
  phase
  started {
    iso
    timestamp
    label
    relative
  }
  finished {
    iso
    timestamp
    label
    relative
  }
  changed
  skipped
  percent
  note
  error
  backupId
  backupLabel
  canRollback
  rollbackProblem
  rolledBack
  userName
}`},ml={id:`c7879d3f62f7b7dd0d75e3f6464ba83feb41f9c5295873c31bb20f1e80c693f9`,name:`FlxMigrateCleanup`,kind:`mutation`,plugin:`flx-migrate`,document:`mutation FlxMigrateCleanup($input: FlxMigrateCleanupInput!) {
  flxMigrateCleanup(input: $input) {
    result {
      deleted
      failed
      leftovers {
        id
        group
        groupLabel
        label
        detail
        checked
      }
    }
    errors {
      code
      message
      field
    }
  }
}`},hl={id:`b375ecaac49e3d06b3237f959116615b1b6b4d32ee1b8076b3db60268f89d594`,name:`FlxMigrateLeftovers`,kind:`query`,plugin:`flx-migrate`,document:`query FlxMigrateLeftovers {
  flxMigrateLeftovers {
    id
    group
    groupLabel
    label
    detail
    checked
  }
}`},gl={id:`2cf404a533ff99298f8f6ee7f8219f49fd9c9eabe29c8d512497d08cdeb75e32`,name:`FlxMigrateOverview`,kind:`query`,plugin:`flx-migrate`,document:`query FlxMigrateOverview {
  flxMigrateOverview {
    backupProblem
    leftovers
    legacyDone {
      iso
      timestamp
      label
    }
    active {
      ...FlxMigrateRunFields
    }
    jobs {
      id
      title
      description
      group
      blocked
      backupType
      pending
      last {
        ...FlxMigrateRunFields
      }
      lastReal {
        ...FlxMigrateRunFields
      }
    }
  }
}

fragment FlxMigrateRunFields on FlxMigrateRun {
  id
  job
  title
  dry
  phase
  started {
    iso
    timestamp
    label
    relative
  }
  finished {
    iso
    timestamp
    label
    relative
  }
  changed
  skipped
  percent
  note
  error
  backupId
  backupLabel
  canRollback
  rollbackProblem
  rolledBack
  userName
}`},_l={id:`f304dcaa5e35fb3351c4ed4f37b44f37733ec992c8b35243e0238850d905be0c`,name:`FlxMigrateRollback`,kind:`mutation`,plugin:`flx-migrate`,document:`mutation FlxMigrateRollback($input: FlxMigrateRollbackInput!) {
  flxMigrateRollback(input: $input) {
    run {
      ...FlxMigrateRunFields
      ...FlxMigrateLogFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxMigrateLogFields on FlxMigrateRun {
  log {
    at {
      iso
      timestamp
      label
    }
    level
    text
  }
}

fragment FlxMigrateRunFields on FlxMigrateRun {
  id
  job
  title
  dry
  phase
  started {
    iso
    timestamp
    label
    relative
  }
  finished {
    iso
    timestamp
    label
    relative
  }
  changed
  skipped
  percent
  note
  error
  backupId
  backupLabel
  canRollback
  rollbackProblem
  rolledBack
  userName
}`},vl={id:`740fe19db041727de13703a827468c14095366b8f4eaffac1ab486333c7ec246`,name:`FlxMigrateRuns`,kind:`query`,plugin:`flx-migrate`,document:`query FlxMigrateRuns {
  flxMigrateRuns {
    ...FlxMigrateRunFields
    ...FlxMigrateLogFields
  }
}

fragment FlxMigrateLogFields on FlxMigrateRun {
  log {
    at {
      iso
      timestamp
      label
    }
    level
    text
  }
}

fragment FlxMigrateRunFields on FlxMigrateRun {
  id
  job
  title
  dry
  phase
  started {
    iso
    timestamp
    label
    relative
  }
  finished {
    iso
    timestamp
    label
    relative
  }
  changed
  skipped
  percent
  note
  error
  backupId
  backupLabel
  canRollback
  rollbackProblem
  rolledBack
  userName
}`},yl={id:`d86c1de4dd3f780f4e149d44cca86624e3e54d9be31207e8439b109b262968bc`,name:`FlxMigrateStart`,kind:`mutation`,plugin:`flx-migrate`,document:`mutation FlxMigrateStart($input: FlxMigrateStartInput!) {
  flxMigrateStart(input: $input) {
    run {
      ...FlxMigrateRunFields
      ...FlxMigrateLogFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxMigrateLogFields on FlxMigrateRun {
  log {
    at {
      iso
      timestamp
      label
    }
    level
    text
  }
}

fragment FlxMigrateRunFields on FlxMigrateRun {
  id
  job
  title
  dry
  phase
  started {
    iso
    timestamp
    label
    relative
  }
  finished {
    iso
    timestamp
    label
    relative
  }
  changed
  skipped
  percent
  note
  error
  backupId
  backupLabel
  canRollback
  rollbackProblem
  rolledBack
  userName
}`},bl={id:`6f86bb2833c1e97c574b43a4a67688e538b52cbbc28b0b6963aba419910285fe`,name:`FlxMigrateStep`,kind:`mutation`,plugin:`flx-migrate`,document:`mutation FlxMigrateStep {
  flxMigrateStep(input: {  }) {
    run {
      ...FlxMigrateRunFields
      ...FlxMigrateLogFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxMigrateLogFields on FlxMigrateRun {
  log {
    at {
      iso
      timestamp
      label
    }
    level
    text
  }
}

fragment FlxMigrateRunFields on FlxMigrateRun {
  id
  job
  title
  dry
  phase
  started {
    iso
    timestamp
    label
    relative
  }
  finished {
    iso
    timestamp
    label
    relative
  }
  changed
  skipped
  percent
  note
  error
  backupId
  backupLabel
  canRollback
  rollbackProblem
  rolledBack
  userName
}`},xl={id:`35a51a76f5741e40190f8fd1f661e719d9995ec0a23f86b2e46206ef85ad50c0`,name:`FlxPaymentAccountDelete`,kind:`mutation`,plugin:`flx-payment`,document:`mutation FlxPaymentAccountDelete($input: FlxPaymentAccountDeleteInput!) {
  flxPaymentAccountDelete(input: $input) {
    message
    errors {
      code
      message
      field
    }
  }
}`},Sl={id:`e29874999c250c1671f3ac6d6a2e9c3abed2e77cde1a0ede56909f7d6e6c3baf`,name:`FlxPaymentAccounts`,kind:`query`,plugin:`flx-payment`,document:`query FlxPaymentAccounts {
  flxPaymentAccounts {
    canManage
    canPartners
    canPos
    kinds {
      value
      label
    }
    kindDefs {
      key
      label
      unit
      unitLabel
      iban
      active
      builtin
      accounts
    }
    ownerTypes {
      value
      label
    }
    currencies
    users {
      value
      label
    }
    partners {
      value
      label
    }
    categories
    banks {
      value
      label
    }
    items {
      databaseId
      kind
      kindLabel
      name
      currency
      iban
      ibanDisplay
      bank
      holder
      ownerType
      ownerTypeLabel
      ownerId
      ownerName
      opening
      openingLabel
      openingAt
      active
      note
      source
      balance
      balanceLabel
      pendingLabel
    }
  }
}`},Cl={id:`9d4e194be47775c89e6ca8f5d759facf39169533feda98e04b091d21af8ef5be`,name:`FlxPaymentAccountSave`,kind:`mutation`,plugin:`flx-payment`,document:`mutation FlxPaymentAccountSave($input: FlxPaymentAccountSaveInput!) {
  flxPaymentAccountSave(input: $input) {
    message
    databaseId
    errors {
      code
      message
      field
    }
  }
}`},wl={id:`bc84c500e6617b3d9957505a0736927544dac68e2a2fcfae86ab548e7628887c`,name:`FlxPaymentAccountsImport`,kind:`mutation`,plugin:`flx-payment`,document:`mutation FlxPaymentAccountsImport($input: FlxPaymentAccountsImportInput!) {
  flxPaymentAccountsImport(input: $input) {
    applied
    created
    updated
    same
    failed
    errors {
      code
      message
      field
    }
    rows {
      line
      action
      name
      kind
      iban
      owner
      message
    }
  }
}`},Tl={id:`e994d99e443eab83955e5d683e928f43c41efd0dd89641cdd4ccbd2d5c2a0dd5`,name:`FlxPaymentAccountsSheet`,kind:`query`,plugin:`flx-payment`,document:`query FlxPaymentAccountsSheet($template: Boolean!) {
  flxPaymentAccountsSheet(template: $template) {
    filename
    data
  }
}`},El={id:`7fc1113453a833d7f898685c803e28b7e11b5f9f1b7a36f23dc3b5b2ef8c011c`,name:`FlxPaymentKindsSave`,kind:`mutation`,plugin:`flx-payment`,document:`mutation FlxPaymentKindsSave($input: FlxPaymentKindsSaveInput!) {
  flxPaymentKindsSave(input: $input) {
    message
    errors {
      code
      message
      field
    }
  }
}`},Dl={id:`d14354d82b2d746bee9e539d484e36bc95bc1fd5513d271c0842a12267c6a640`,name:`FlxPaymentMatchDecide`,kind:`mutation`,plugin:`flx-payment`,document:`mutation FlxPaymentMatchDecide($input: FlxPaymentMatchDecideInput!) {
  flxPaymentMatchDecide(input: $input) {
    message
    errors {
      code
      message
      field
    }
  }
}`},Ol={id:`d041ecc98c337068b580936157b40a275fe808a9b8554f4a81878cc59c009c34`,name:`FlxPaymentMatches`,kind:`query`,plugin:`flx-payment`,document:`query FlxPaymentMatches($status: String, $mine: Boolean, $page: Int) {
  flxPaymentMatches(status: $status, mine: $mine, page: $page) {
    total
    page
    pages
    ai
    users {
      value
      label
    }
    nodes {
      databaseId
      moveId
      moveRef
      moveDate
      moveAmountLabel
      moveParty
      moveAccount
      moveNote
      targetType
      targetTypeLabel
      targetId
      targetLabel
      targetUrl
      targetAmountLabel
      targetParty
      staffName
      staffId
      score
      reasons
      source
      status
      statusLabel
      askedName
      question
    }
  }
}`},kl={id:`01301a34803d1d0afcf2fc67d00cbf6b3f34b1b05c5ac4324baf9ac5fd394580`,name:`FlxPaymentMatchScan`,kind:`mutation`,plugin:`flx-payment`,document:`mutation FlxPaymentMatchScan($input: FlxPaymentMatchScanInput!) {
  flxPaymentMatchScan(input: $input) {
    message
    count
    errors {
      code
      message
      field
    }
  }
}`},Al={id:`c8b33f2f39639ffb36ef1a961f795c70b144425c635ec666f5b3fa637d9916f8`,name:`FlxPaymentMoves`,kind:`query`,plugin:`flx-payment`,document:`query FlxPaymentMoves($account: Int, $kind: String, $status: String, $search: String, $from: String, $to: String, $page: Int) {
  flxPaymentMoves(
    account: $account
    kind: $kind
    status: $status
    search: $search
    from: $from
    to: $to
    page: $page
  ) {
    total
    page
    pages
    nodes {
      databaseId
      ref
      kind
      kindLabel
      status
      statusLabel
      fromAccount
      fromName
      toAccount
      toName
      amount
      amountLabel
      toAmount
      toAmountLabel
      currency
      date
      bankRef
      category
      party
      partyIban
      linkLabel
      linkUrl
      handover
      note
      auto
      createdBy
    }
  }
}`},jl={id:`50b7f3b687b7c848debe8a5f3e9d3d5b30c77d97428302f4cfd9017ab7e057ab`,name:`FlxPaymentMoveSave`,kind:`mutation`,plugin:`flx-payment`,document:`mutation FlxPaymentMoveSave($input: FlxPaymentMoveSaveInput!) {
  flxPaymentMoveSave(input: $input) {
    message
    databaseId
    ref
    errors {
      code
      message
      field
    }
  }
}`},Ml={id:`26d811ef7668468a44682d283901a6b15ba68be9c47157fec0afede5fd9f3ebf`,name:`FlxPaymentMoveVoid`,kind:`mutation`,plugin:`flx-payment`,document:`mutation FlxPaymentMoveVoid($input: FlxPaymentMoveVoidInput!) {
  flxPaymentMoveVoid(input: $input) {
    message
    errors {
      code
      message
      field
    }
  }
}`},Nl={id:`7d71df95273b2074f284c9656b29e799c49168bc3793159ec7e8884a0e0f0495`,name:`FlxPaymentReceipts`,kind:`query`,plugin:`flx-payment`,document:`query FlxPaymentReceipts($search: String, $source: String, $linked: String, $page: Int) {
  flxPaymentReceipts(
    search: $search
    source: $source
    linked: $linked
    page: $page
  ) {
    total
    page
    pages
    sources {
      value
      label
    }
    nodes {
      databaseId
      payer
      dekontNo
      amountLabel
      date
      recipient
      iban
      source
      sourceLabel
      moveRef
      orderLabel
      orderUrl
      twins
      createdAt
      createdBy
    }
  }
}`},Pl={id:`da3779bc999564f49d80324d7f343ca0d60e86ba368437d8a3634b810cdaed2e`,name:`FlxPaymentSlip`,kind:`query`,plugin:`flx-payment`,document:`query FlxPaymentSlip {
  flxPaymentSlip {
    ...FlxPaymentSlipFields
  }
}

fragment FlxPaymentSlipFields on FlxPaymentSlipSettings {
  on
  orders
  donations
  whatsapp
  email
  prefix
  color
  colorHolder
  accent
  accentHolder
  signer
  signerTitle
  thanks
  note
  noteHolder
  orgName
  pdf
  sampleUrl
}`},Fl={id:`405c46e624abf333a850d4ea9d26d87f23e602fc3f07a6783f59c1a47d6c6ab0`,name:`FlxPaymentSlipSave`,kind:`mutation`,plugin:`flx-payment`,document:`mutation FlxPaymentSlipSave($input: FlxPaymentSlipSaveInput!) {
  flxPaymentSlipSave(input: $input) {
    settings {
      ...FlxPaymentSlipFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxPaymentSlipFields on FlxPaymentSlipSettings {
  on
  orders
  donations
  whatsapp
  email
  prefix
  color
  colorHolder
  accent
  accentHolder
  signer
  signerTitle
  thanks
  note
  noteHolder
  orgName
  pdf
  sampleUrl
}`},Il={id:`66f55816df0d2eb5a1c3ac559a41444b33db3583c1c59f411adfcbf19bf4049a`,name:`FlxPaymentStatementImport`,kind:`mutation`,plugin:`flx-payment`,document:`mutation FlxPaymentStatementImport($input: FlxPaymentStatementImportInput!) {
  flxPaymentStatementImport(input: $input) {
    applied
    bank
    bankLabel
    account
    accountName
    created
    same
    failed
    rows {
      row
      date
      amountLabel
      party
      partyIban
      bankRef
      description
      status
      statusLabel
      message
      moveId
    }
    errors {
      code
      message
      field
    }
  }
}`},Ll={id:`42082b8e558e85edc6707d34ccc28c3b8e6b72fd28c53a27fd9dcf8696b01254`,name:`FlxPosAccountDelete`,kind:`mutation`,plugin:`flx-payment`,document:`mutation FlxPosAccountDelete($input: FlxPosAccountDeleteInput!) {
  flxPosAccountDelete(input: $input) {
    accounts {
      ...FlxPosAccountFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxPosAccountFields on FlxPosAccount {
  id
  provider
  providerName
  group
  label
  name
  enabled
  test
  mode
  currencies
  instMin
  title
  display
  notifyUrl
  takesCard
  creds {
    key
    value
    isSet
    mask
  }
  installments {
    count
    rate
  }
}`},Rl={id:`d3b6618dcf474d711182cdc93063790717cfb98d64dfddd46889bce573b8dc8b`,name:`FlxPosAccounts`,kind:`query`,plugin:`flx-payment`,document:`query FlxPosAccounts {
  flxPosAccounts {
    ...FlxPosAccountFields
  }
  flxPosProviders {
    id
    name
    group
    ready
    currencies
    caps
    notes
    testCards
    modes {
      value
      label
    }
    fields {
      key
      label
      secret
      help
      defaultValue
    }
    endpoints {
      value
      label
    }
  }
  flxPosSettings {
    ...FlxPosSettingsFields
  }
}

fragment FlxPosAccountFields on FlxPosAccount {
  id
  provider
  providerName
  group
  label
  name
  enabled
  test
  mode
  currencies
  instMin
  title
  display
  notifyUrl
  takesCard
  creds {
    key
    value
    isSet
    mask
  }
  installments {
    count
    rate
  }
}

fragment FlxPosSettingsFields on FlxPosSettings {
  cardTitle
  cardDesc
  cardAccount
  display
  showBrands
  blockFallback
  saveLog
  routes {
    value
    label
  }
  displays {
    value
    label
  }
}`},zl={id:`a950036a9e4002ecbd019ee9a175a96217efbb118b6e488754294db8172a7c6e`,name:`FlxPosAccountSave`,kind:`mutation`,plugin:`flx-payment`,document:`mutation FlxPosAccountSave($input: FlxPosAccountSaveInput!) {
  flxPosAccountSave(input: $input) {
    account {
      ...FlxPosAccountFields
    }
    accounts {
      ...FlxPosAccountFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxPosAccountFields on FlxPosAccount {
  id
  provider
  providerName
  group
  label
  name
  enabled
  test
  mode
  currencies
  instMin
  title
  display
  notifyUrl
  takesCard
  creds {
    key
    value
    isSet
    mask
  }
  installments {
    count
    rate
  }
}`},Bl={id:`7605fa5abfa8d83fb3b2c8f27a3aca56a3504dde0f850ca10be7edade982fb27`,name:`FlxPosAccountTest`,kind:`mutation`,plugin:`flx-payment`,document:`mutation FlxPosAccountTest($input: FlxPosAccountTestInput!) {
  flxPosAccountTest(input: $input) {
    result {
      ok
      supported
      message
    }
    errors {
      code
      message
      field
    }
  }
}`},Vl={id:`afc3c714e59558a8754484e117ecafcc1f9106713db50c030dd6db3361b9ddc3`,name:`FlxPosMethods`,kind:`query`,plugin:`flx-payment`,document:`query FlxPosMethods {
  flxPosMethods {
    ...FlxPosMethodsFields
  }
}

fragment FlxPosMethodsFields on FlxPosMethods {
  blockCheckout
  cardMethod
  cardMethodOwner
  checkoutUrl
  currency
  cardChoices {
    value
    label
  }
  methods {
    id
    title
    methodTitle
    description
    enabled
    order
    icons
    flux
    hidden
    hasFields
    offline
    settingsUrl
    caps {
      key
      label
      help
      state
      note
    }
  }
}`},Hl={id:`feae8abe7c2290c6bd90665ed902cf45fa4004d82c4db2bab2a82bfc7517b14b`,name:`FlxPosMethodsUpdate`,kind:`mutation`,plugin:`flx-payment`,document:`mutation FlxPosMethodsUpdate($input: FlxPosMethodsUpdateInput!) {
  flxPosMethodsUpdate(input: $input) {
    methods {
      ...FlxPosMethodsFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxPosMethodsFields on FlxPosMethods {
  blockCheckout
  cardMethod
  cardMethodOwner
  checkoutUrl
  currency
  cardChoices {
    value
    label
  }
  methods {
    id
    title
    methodTitle
    description
    enabled
    order
    icons
    flux
    hidden
    hasFields
    offline
    settingsUrl
    caps {
      key
      label
      help
      state
      note
    }
  }
}`},Ul={id:`f2b12a5ec0fe1d6a86330ac32b62a9a5106dd965395bb52e993d40240e837d5c`,name:`FlxPosSettingsUpdate`,kind:`mutation`,plugin:`flx-payment`,document:`mutation FlxPosSettingsUpdate($input: FlxPosSettingsUpdateInput!) {
  flxPosSettingsUpdate(input: $input) {
    settings {
      ...FlxPosSettingsFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxPosSettingsFields on FlxPosSettings {
  cardTitle
  cardDesc
  cardAccount
  display
  showBrands
  blockFallback
  saveLog
  routes {
    value
    label
  }
  displays {
    value
    label
  }
}`},Wl={id:`85c9a81b372991d843c90522ae0efc54ad2fe5c093206e5f8dfee6b27b2487cf`,name:`FlxPosTxnRefund`,kind:`mutation`,plugin:`flx-payment`,document:`mutation FlxPosTxnRefund($input: FlxPosTxnRefundInput!) {
  flxPosTxnRefund(input: $input) {
    txn {
      ...FlxPosTxnRow
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxPosMoney on FlxMoney {
  amount
  currency
  formatted
}

fragment FlxPosTxnRow on FlxPosTxn {
  databaseId
  ref
  bankRef
  kind
  account
  accountName
  orderId
  orderNumber
  orderUrl
  installment
  card
  status
  message
  test
  refundable
  amount {
    ...FlxPosMoney
  }
  refunded {
    ...FlxPosMoney
  }
  created {
    ...FlxPosWhen
  }
}

fragment FlxPosWhen on FlxDateTime {
  iso
  timestamp
  label
  relative
}`},Gl={id:`667d5bcef75f3e3b0726b965bc3bf5e6d4b5f7f87ca5d1f2d71e837710644801`,name:`FlxPosTxns`,kind:`query`,plugin:`flx-payment`,document:`query FlxPosTxns($first: Int, $after: String, $status: FlxPosTxnStatus, $account: String, $search: String) {
  flxPosTxns(
    first: $first
    after: $after
    status: $status
    account: $account
    search: $search
  ) {
    nodes {
      ...FlxPosTxnRow
    }
    pageInfo {
      hasNextPage
      endCursor
    }
  }
}

fragment FlxPosMoney on FlxMoney {
  amount
  currency
  formatted
}

fragment FlxPosTxnRow on FlxPosTxn {
  databaseId
  ref
  bankRef
  kind
  account
  accountName
  orderId
  orderNumber
  orderUrl
  installment
  card
  status
  message
  test
  refundable
  amount {
    ...FlxPosMoney
  }
  refunded {
    ...FlxPosMoney
  }
  created {
    ...FlxPosWhen
  }
}

fragment FlxPosWhen on FlxDateTime {
  iso
  timestamp
  label
  relative
}`},Kl={id:`8475313bd287a3d2bbf784eb2da2abcae1fbc70a38f9c1d6257b9251ea9c0873`,name:`FlxRecaptchaKeysTest`,kind:`mutation`,plugin:`flx-recaptcha`,document:`mutation FlxRecaptchaKeysTest($input: FlxRecaptchaKeysTestInput!) {
  flxRecaptchaKeysTest(input: $input) {
    result {
      ok
      message
      score
    }
    settings {
      ...FlxRecaptchaSettingsFields
    }
    forms {
      ...FlxRecaptchaFormRow
    }
    status {
      ...FlxRecaptchaStatusFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxRecaptchaFormRow on FlxRecaptchaForm {
  key
  label
  description
  group
  groupLabel
  available
  enabled
  passed
  blocked
}

fragment FlxRecaptchaSettingsFields on FlxRecaptchaSettings {
  version
  siteKey
  siteKeyLocked
  secretSaved
  secretHint
  secretLocked
  threshold
  domain
  v2Theme
  v2Size
  hideBadge
  skipLoggedIn
  failOpen
  allowIps
  currentIp
  keysVerified
  disabledByConstant
  formsOverlap
}

fragment FlxRecaptchaStatusFields on FlxRecaptchaStatus {
  state
  version
  formsOn
  formsAvailable
  passed
  blocked
  lastTest {
    time {
      iso
      label
    }
    ok
    message
  }
  lastError {
    time {
      iso
      label
    }
    kind
    reason
    letPass
  }
}`},ql={id:`9c0623f86ccc32d8df7367593176ecb135881242b39ad7dca166ac7c9ab9a98d`,name:`FlxRecaptchaScreen`,kind:`query`,plugin:`flx-recaptcha`,document:`query FlxRecaptchaScreen {
  flxRecaptchaSettings {
    ...FlxRecaptchaSettingsFields
  }
  flxRecaptchaForms {
    ...FlxRecaptchaFormRow
  }
  flxRecaptchaStatus {
    ...FlxRecaptchaStatusFields
  }
}

fragment FlxRecaptchaFormRow on FlxRecaptchaForm {
  key
  label
  description
  group
  groupLabel
  available
  enabled
  passed
  blocked
}

fragment FlxRecaptchaSettingsFields on FlxRecaptchaSettings {
  version
  siteKey
  siteKeyLocked
  secretSaved
  secretHint
  secretLocked
  threshold
  domain
  v2Theme
  v2Size
  hideBadge
  skipLoggedIn
  failOpen
  allowIps
  currentIp
  keysVerified
  disabledByConstant
  formsOverlap
}

fragment FlxRecaptchaStatusFields on FlxRecaptchaStatus {
  state
  version
  formsOn
  formsAvailable
  passed
  blocked
  lastTest {
    time {
      iso
      label
    }
    ok
    message
  }
  lastError {
    time {
      iso
      label
    }
    kind
    reason
    letPass
  }
}`},Jl={id:`2d24402e0c3acaad9aeb96bea6cb25a54ff8664cf8103f515b767c891690206e`,name:`FlxRecaptchaSettingsUpdate`,kind:`mutation`,plugin:`flx-recaptcha`,document:`mutation FlxRecaptchaSettingsUpdate($input: FlxRecaptchaSettingsUpdateInput!) {
  flxRecaptchaSettingsUpdate(input: $input) {
    settings {
      ...FlxRecaptchaSettingsFields
    }
    forms {
      ...FlxRecaptchaFormRow
    }
    status {
      ...FlxRecaptchaStatusFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxRecaptchaFormRow on FlxRecaptchaForm {
  key
  label
  description
  group
  groupLabel
  available
  enabled
  passed
  blocked
}

fragment FlxRecaptchaSettingsFields on FlxRecaptchaSettings {
  version
  siteKey
  siteKeyLocked
  secretSaved
  secretHint
  secretLocked
  threshold
  domain
  v2Theme
  v2Size
  hideBadge
  skipLoggedIn
  failOpen
  allowIps
  currentIp
  keysVerified
  disabledByConstant
  formsOverlap
}

fragment FlxRecaptchaStatusFields on FlxRecaptchaStatus {
  state
  version
  formsOn
  formsAvailable
  passed
  blocked
  lastTest {
    time {
      iso
      label
    }
    ok
    message
  }
  lastError {
    time {
      iso
      label
    }
    kind
    reason
    letPass
  }
}`},Yl={id:`21a336969a0dc41b8caaa1be0a20b9bd740359347ff57bc8cb72f70ca6254f9e`,name:`FlxRoleCreate`,kind:`mutation`,plugin:`flx-admin`,document:`mutation FlxRoleCreate($input: FlxRoleCreateInput!) {
  flxRoleCreate(input: $input) {
    role {
      ...FlxRoleRow
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxRoleRow on FlxRole {
  key
  label
  description
  custom
  memberCount
  capabilities
  home
}`},Xl={id:`2bd5579ac1188eadb0dff5235840b66098c68b1b0d9e5d9a86c1a07b54d3acea`,name:`FlxRoleDelete`,kind:`mutation`,plugin:`flx-admin`,document:`mutation FlxRoleDelete($input: FlxRoleDeleteInput!) {
  flxRoleDelete(input: $input) {
    deletedKey
    errors {
      code
      message
      field
    }
  }
}`},Zl={id:`fe479694cd80da7cae866416421943cec7335219089360cf87433625b97a6909`,name:`FlxRoleOrgCreate`,kind:`mutation`,plugin:`flx-admin`,document:`mutation FlxRoleOrgCreate($input: FlxRoleOrgCreateInput!) {
  flxRoleOrgCreate(input: $input) {
    org {
      id
      name
    }
    errors {
      code
      message
      field
    }
  }
}`},Ql={id:`40057e30c1cefade81a40963cf1912725d5f80f346e287b35e81ffe8ba8e4bdb`,name:`FlxRolePersonSave`,kind:`mutation`,plugin:`flx-admin`,document:`mutation FlxRolePersonSave($input: FlxRolePersonSaveInput!) {
  flxRolePersonSave(input: $input) {
    person {
      ...FlxRolePersonRow
    }
    roles {
      key
      memberCount
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxRoleMemberRow on FlxRoleMember {
  databaseId
  name
  email
  phone {
    display
    e164
  }
  editUrl
  referralLink
}

fragment FlxRolePersonRow on FlxRoleMember {
  ...FlxRoleMemberRow
  firstName
  lastName
  role
  roleLabel
  admin
  org {
    id
    name
  }
  iban
  ibanHolder
}`},$l={id:`20e6cdbb88f7639a8749e74cf75ef58a4ab704143f0cf0fa3474dbb2366cb1d0`,name:`FlxRoleReset`,kind:`mutation`,plugin:`flx-admin`,document:`mutation FlxRoleReset($input: FlxRoleResetInput!) {
  flxRoleReset(input: $input) {
    role {
      ...FlxRoleRow
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxRoleRow on FlxRole {
  key
  label
  description
  custom
  memberCount
  capabilities
  home
}`},eu={id:`0a4da13faad85546b92fab5b45716dab5b06e87791475a9dfaa4664888375658`,name:`FlxRolesSave`,kind:`mutation`,plugin:`flx-admin`,document:`mutation FlxRolesSave($input: FlxRolesSaveInput!) {
  flxRolesSave(input: $input) {
    roles {
      ...FlxRoleRow
    }
    config {
      ...FlxRolesConfigFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxRoleRow on FlxRole {
  key
  label
  description
  custom
  memberCount
  capabilities
  home
}

fragment FlxRolesConfigFields on FlxRolesConfig {
  referralDays
  newUserUrl
  permissionsUrl
  homeChoices {
    key
    label
  }
}`},tu={id:`2c22565866bcebf0aaed510b75bec73444fc8257c8d2b327873e9c2963c59030`,name:`FlxRolesScreen`,kind:`query`,plugin:`flx-admin`,document:`query FlxRolesScreen($members: Int = 50) {
  flxRoles {
    ...FlxRoleRow
    members(first: $members) {
      ...FlxRoleMemberPage
    }
  }
  flxRoleCapabilityGroups {
    key
    label
    plugin
    active
    capabilities {
      key
      label
      locked
      broad
      pending
    }
  }
  flxRolesConfig {
    ...FlxRolesConfigFields
  }
}

fragment FlxRoleMemberPage on FlxRoleMemberConnection {
  nodes {
    ...FlxRoleMemberRow
  }
  pageInfo {
    hasNextPage
    endCursor
  }
  totalCount
}

fragment FlxRoleMemberRow on FlxRoleMember {
  databaseId
  name
  email
  phone {
    display
    e164
  }
  editUrl
  referralLink
}

fragment FlxRoleRow on FlxRole {
  key
  label
  description
  custom
  memberCount
  capabilities
  home
}

fragment FlxRolesConfigFields on FlxRolesConfig {
  referralDays
  newUserUrl
  permissionsUrl
  homeChoices {
    key
    label
  }
}`},nu={id:`78c9a36856f5708c3acb491c0b192f086f6f97b7f8cc3053d081e4feabab5538`,name:`FlxSecurityScreen`,kind:`query`,plugin:`flx-admin`,document:`query FlxSecurityScreen {
  flxTwoFactor {
    ...FlxTwoFactorFields
  }
}

fragment FlxTwoFactorFields on FlxTwoFactor {
  enabled
  customers
  remind
  graceDays
  trustedDays
  methods {
    key
    label
    description
    enabled
    available
    hint
    setupUrl
  }
  roles {
    key
    label
    required
    people
    protected
  }
  people {
    databaseId
    name
    email
    roleLabel
    methods
    required
    dueAt
    isSelf
    canReset
    editUrl
  }
  peopleTotal
  peopleProtected
  customersProtected
  selfProtected
  selfUrl
}`},ru={id:`ffb1f1270dbb29e6ea3dd0dc03763582f2900b86ea3998d2a4ed30192730f201`,name:`FlxSeoAuditRun`,kind:`mutation`,plugin:`flx-seo`,document:`mutation FlxSeoAuditRun($input: FlxSeoAuditRunInput!) {
  flxSeoAuditRun(input: $input) {
    audit {
      ...FlxSeoAuditFields
    }
    history {
      ...FlxSeoHistoryFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxSeoAuditFields on FlxSeoAudit {
  counts {
    ...FlxSeoCountsFields
  }
  local {
    time {
      iso
      label
      relative
    }
    url
    durationMs
    httpStatus
  }
  pageSpeed {
    strategy
    time {
      iso
      label
      relative
    }
    url
    lighthouse
    scores {
      category
      label
      score
      passed
      total
    }
    metrics {
      key
      label
      value
      score
    }
  }
  agentic {
    id
    label
    passed
  }
  agenticPassed
  auditUrl
  mcpServerOn
  llmsUrl
  live {
    host
    time {
      iso
      label
      relative
    }
    durationMs
    error
    rows {
      id
      group
      groupLabel
      label
      status
      detail
    }
  }
  findings {
    id
    title
    priority
    priorityLabel
    category
    categoryLabel
    also
    detail
    fix
    owner
    ownerLabel
    items
    sources
    fixId
    fixLabel
  }
}

fragment FlxSeoCountsFields on FlxSeoCounts {
  critical
  high
  medium
  low
}

fragment FlxSeoHistoryFields on FlxSeoHistory {
  total
  running
  errors
  next {
    iso
    label
  }
  entries {
    time {
      iso
      label
      relative
    }
    trigger
    triggerLabel
    url
    counts {
      ...FlxSeoCountsFields
    }
    scores {
      strategy
      category
      label
      score
    }
    metrics {
      strategy
      fcp
      lcp
      tbt
      cls
      si
    }
    agentic
    added {
      id
      title
    }
    resolved {
      id
      title
    }
  }
}`},iu={id:`00b2fddf694a4c01d2e3aff4faf8b478be04310d1b36b4ccbd351cfe724dd5d1`,name:`FlxSeoAuditScreen`,kind:`query`,plugin:`flx-seo`,document:`query FlxSeoAuditScreen($history: Int = 30) {
  flxSeoAudit {
    ...FlxSeoAuditFields
  }
  flxSeoAuditHistory(limit: $history) {
    ...FlxSeoHistoryFields
  }
}

fragment FlxSeoAuditFields on FlxSeoAudit {
  counts {
    ...FlxSeoCountsFields
  }
  local {
    time {
      iso
      label
      relative
    }
    url
    durationMs
    httpStatus
  }
  pageSpeed {
    strategy
    time {
      iso
      label
      relative
    }
    url
    lighthouse
    scores {
      category
      label
      score
      passed
      total
    }
    metrics {
      key
      label
      value
      score
    }
  }
  agentic {
    id
    label
    passed
  }
  agenticPassed
  auditUrl
  mcpServerOn
  llmsUrl
  live {
    host
    time {
      iso
      label
      relative
    }
    durationMs
    error
    rows {
      id
      group
      groupLabel
      label
      status
      detail
    }
  }
  findings {
    id
    title
    priority
    priorityLabel
    category
    categoryLabel
    also
    detail
    fix
    owner
    ownerLabel
    items
    sources
    fixId
    fixLabel
  }
}

fragment FlxSeoCountsFields on FlxSeoCounts {
  critical
  high
  medium
  low
}

fragment FlxSeoHistoryFields on FlxSeoHistory {
  total
  running
  errors
  next {
    iso
    label
  }
  entries {
    time {
      iso
      label
      relative
    }
    trigger
    triggerLabel
    url
    counts {
      ...FlxSeoCountsFields
    }
    scores {
      strategy
      category
      label
      score
    }
    metrics {
      strategy
      fcp
      lcp
      tbt
      cls
      si
    }
    agentic
    added {
      id
      title
    }
    resolved {
      id
      title
    }
  }
}`},au={id:`97d49670dd4df105502f5013764c377eaadec82d4f58ba3d9d0f8d3a00566bd2`,name:`FlxSeoContentCheck`,kind:`query`,plugin:`flx-seo`,document:`query FlxSeoContentCheck($limit: Int = 300) {
  flxSeoContentCheck(limit: $limit) {
    checked
    total
    items {
      databaseId
      title
      postType
      url
      editUrl
      issues {
        level
        code
        message
      }
    }
  }
}`},ou={id:`1a439f8000462fba54f261ea914f448e29304dd3b5b88ac59a4ef6922dba0c21`,name:`FlxSeoFixApply`,kind:`mutation`,plugin:`flx-seo`,document:`mutation FlxSeoFixApply($input: FlxSeoFixApplyInput!) {
  flxSeoFixApply(input: $input) {
    audit {
      ...FlxSeoAuditFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxSeoAuditFields on FlxSeoAudit {
  counts {
    ...FlxSeoCountsFields
  }
  local {
    time {
      iso
      label
      relative
    }
    url
    durationMs
    httpStatus
  }
  pageSpeed {
    strategy
    time {
      iso
      label
      relative
    }
    url
    lighthouse
    scores {
      category
      label
      score
      passed
      total
    }
    metrics {
      key
      label
      value
      score
    }
  }
  agentic {
    id
    label
    passed
  }
  agenticPassed
  auditUrl
  mcpServerOn
  llmsUrl
  live {
    host
    time {
      iso
      label
      relative
    }
    durationMs
    error
    rows {
      id
      group
      groupLabel
      label
      status
      detail
    }
  }
  findings {
    id
    title
    priority
    priorityLabel
    category
    categoryLabel
    also
    detail
    fix
    owner
    ownerLabel
    items
    sources
    fixId
    fixLabel
  }
}

fragment FlxSeoCountsFields on FlxSeoCounts {
  critical
  high
  medium
  low
}`},su={id:`fa7f2e42636c7fd69983e7637be5625f01102cc336c76b7e751dfc6b25299aea`,name:`FlxSeoGuide`,kind:`query`,plugin:`flx-seo`,document:`query FlxSeoGuide($lang: FlxSeoGuideLang) {
  flxSeoGuide(lang: $lang) {
    lang
    markdown
    sections
  }
}`},cu={id:`84dfec5a3b859e284998fc8124abae04e2fdd4419dac91ab6cb5971882673a9d`,name:`FlxSeoIndexNowSubmit`,kind:`mutation`,plugin:`flx-seo`,document:`mutation FlxSeoIndexNowSubmit($input: FlxSeoIndexNowSubmitInput!) {
  flxSeoIndexNowSubmit(input: $input) {
    submitted
    setup {
      ...FlxSeoSetupFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxSeoSetupFields on FlxSeoSetup {
  otherPlugin
  aiReady
  blogName
  homeUrl
  sitemapUrl
  logoDefault
  imageDefault
  homeTitle
  homeDesc
  sitekit
  sitePublic
  indexnowKey
  indexnowUrl
  indexnowLast
  indexnowReady
  psiKeySaved
  adminEmail
  guideSections
  engines {
    key
    field
    name
    url
    link
    placeholder
    help
  }
}`},lu={id:`59e6780cadb6bc0d4dcecc09e482056c52aeb00879b5b1c00fa35049f815dea2`,name:`FlxSeoPsiKeySave`,kind:`mutation`,plugin:`flx-seo`,document:`mutation FlxSeoPsiKeySave($input: FlxSeoPsiKeySaveInput!) {
  flxSeoPsiKeySave(input: $input) {
    saved
    errors {
      code
      message
      field
    }
  }
}`},uu={id:`fa0cc56b17bc4b20b9690ff837a6ed95a7991e5a5e4ac75dd7e496218bfa74a8`,name:`FlxSeoSettingsSave`,kind:`mutation`,plugin:`flx-seo`,document:`mutation FlxSeoSettingsSave($flxseo: FlxSettingsFlxseoInput!) {
  flxSettingsUpdate(input: { flxseo: $flxseo }) {
    settings {
      flxseo {
        ...FlxSeoSettingsFields
      }
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxSeoSettingsFields on FlxSettingsFlxseo {
  enabled
  siteName
  altName
  sep
  homeTitle
  homeDesc
  ogImage
  verifyGoogle
  verifyBing
  verifyYandex
  verifyNaver
  verifySeznam
  verifyBaidu
  indexnow
  noindexShop
  noindexSearch
  noindexAuthor
  noindexTags
  autoAlt
  orgName
  orgType
  founding
  logo
  street
  locality
  postal
  country
  phone
  email
  sameAs
  twitter
  knowsAbout
  areaServed
  donateLabel
  donateUrl
  llms
  llmsIntro
  webmcp
  markdown
  contentSignal
  csSearch
  csAiInput
  csAiTrain
  hdrFrame
  hdrCoop
  hdrCsp
  hstsSub
  hstsPreload
  auditFreq
  auditDay
  auditHour
  auditPsi
  auditMail
  auditMailTo
  auditLive
  hdrPerm
  hideUsers
  hideVersions
  noXmlrpc
}`},du={id:`c3cc9d6ecdc08dba99fd7d10be34a6ba8deac59a936281886505373dc5dc4b2f`,name:`FlxSeoSettingsScreen`,kind:`query`,plugin:`flx-seo`,document:`query FlxSeoSettingsScreen {
  flxSettings {
    flxseo {
      ...FlxSeoSettingsFields
    }
  }
  flxSeoSetup {
    ...FlxSeoSetupFields
  }
}

fragment FlxSeoSettingsFields on FlxSettingsFlxseo {
  enabled
  siteName
  altName
  sep
  homeTitle
  homeDesc
  ogImage
  verifyGoogle
  verifyBing
  verifyYandex
  verifyNaver
  verifySeznam
  verifyBaidu
  indexnow
  noindexShop
  noindexSearch
  noindexAuthor
  noindexTags
  autoAlt
  orgName
  orgType
  founding
  logo
  street
  locality
  postal
  country
  phone
  email
  sameAs
  twitter
  knowsAbout
  areaServed
  donateLabel
  donateUrl
  llms
  llmsIntro
  webmcp
  markdown
  contentSignal
  csSearch
  csAiInput
  csAiTrain
  hdrFrame
  hdrCoop
  hdrCsp
  hstsSub
  hstsPreload
  auditFreq
  auditDay
  auditHour
  auditPsi
  auditMail
  auditMailTo
  auditLive
  hdrPerm
  hideUsers
  hideVersions
  noXmlrpc
}

fragment FlxSeoSetupFields on FlxSeoSetup {
  otherPlugin
  aiReady
  blogName
  homeUrl
  sitemapUrl
  logoDefault
  imageDefault
  homeTitle
  homeDesc
  sitekit
  sitePublic
  indexnowKey
  indexnowUrl
  indexnowLast
  indexnowReady
  psiKeySaved
  adminEmail
  guideSections
  engines {
    key
    field
    name
    url
    link
    placeholder
    help
  }
}`},fu={id:`b8f91c52dab2869ea091bb25833ba93b1b5ba0eb62b369c3cff557466b3478ba`,name:`FlxSetupAutoUpdateSet`,kind:`mutation`,plugin:`flx-setup`,document:`mutation FlxSetupAutoUpdateSet($input: FlxSetupAutoUpdateSetInput!) {
  flxSetupAutoUpdateSet(input: $input) {
    on
    label
    errors {
      ...FlxSetupErrors
    }
  }
}

fragment FlxSetupErrors on FlxUserError {
  code
  message
  field
}`},pu={id:`327a745eaebc60ab14f76d453be58e38f0399b212c0c15b87d2dbd1488a731c4`,name:`FlxSetupBackupsDelete`,kind:`mutation`,plugin:`flx-setup`,document:`mutation FlxSetupBackupsDelete($input: FlxSetupBackupsDeleteInput!) {
  flxSetupBackupsDelete(input: $input) {
    deleted
    retention {
      ...FlxSetupRetentionFields
    }
    errors {
      ...FlxSetupErrors
    }
  }
}

fragment FlxSetupErrors on FlxUserError {
  code
  message
  field
}

fragment FlxSetupRetentionFields on FlxSetupRetention {
  available
  days
  choices
  count
  size
  settingsUrl
}`},mu={id:`5c3dea411ce3bbfc57b8945d04dd11c857a00fe726bc27e95ea52175cd11ac3f`,name:`FlxSetupCheck`,kind:`mutation`,plugin:`flx-setup`,document:`mutation FlxSetupCheck {
  flxSetupCheck(input: {  }) {
    ok
    pendingCount
    checkedLabel
    summary
    errors {
      ...FlxSetupErrors
    }
  }
}

fragment FlxSetupErrors on FlxUserError {
  code
  message
  field
}`},hu={id:`eb8d9ce62c7a472da893ca374c342e81ceb58a4aff227e9adc67cf501aa9c504`,name:`FlxSetupCloudCard`,kind:`mutation`,plugin:`flx-setup`,document:`mutation FlxSetupCloudCard($input: FlxSetupCloudCardInput!) {
  flxSetupCloudCard(input: $input) {
    cloud {
      ...FlxSetupCloudFields
    }
    errors {
      ...FlxSetupErrors
    }
  }
}

fragment FlxSetupCloudFields on FlxSetupCloud {
  connected
  title
  text
  note
  error
  manageUrl
  postUrl
  flash
  flashType
  hidden
  hideDays
  actions {
    action
    label
    nonce
    kind
  }
}

fragment FlxSetupErrors on FlxUserError {
  code
  message
  field
}`},gu={id:`eec0142a4b5a9a7196095bff33e20721af4f68725b6c1fbccc758d9849078468`,name:`FlxSetupGoogleCardDismiss`,kind:`mutation`,plugin:`flx-setup`,document:`mutation FlxSetupGoogleCardDismiss($input: FlxSetupGoogleCardDismissInput!) {
  flxSetupGoogleCardDismiss(input: $input) {
    ok
    errors {
      ...FlxSetupErrors
    }
  }
}

fragment FlxSetupErrors on FlxUserError {
  code
  message
  field
}`},_u={id:`37263135928406a3c3b43057dea2d7a20158ccc4683a8309d560bf066b087d66`,name:`FlxSetupGoogleCards`,kind:`query`,plugin:`flx-setup`,document:`query FlxSetupGoogleCards {
  flxSetupGoogleCards {
    id
    title
    text
    button
    installUrl
    dismissUrl
  }
}`},vu={id:`fea5c46697571e499c36f813537e124a23f33e2a3b616d09264af5ef3fec1d26`,name:`FlxSetupHistory`,kind:`query`,plugin:`flx-setup`,document:`query FlxSetupHistory($page: Int) {
  flxSetupHistory(page: $page) {
    rows {
      time {
        iso
        label
        relative
      }
      name
      action
      success
      message
      by
      backup {
        id
        deleted
        size
        locked
        keepUntil {
          label
        }
        deletable
        selectable
        url
      }
    }
    total
    pages
    page
    canDelete
    backupPage
    retention {
      ...FlxSetupRetentionFields
    }
  }
}

fragment FlxSetupRetentionFields on FlxSetupRetention {
  available
  days
  choices
  count
  size
  settingsUrl
}`},yu={id:`6c9941eefcb59ba827d304f3336844f4a348ecb3f1b549a96d805b1c48412b6b`,name:`FlxSetupManage`,kind:`mutation`,plugin:`flx-setup`,document:`mutation FlxSetupManage($input: FlxSetupManageInput!) {
  flxSetupManage(input: $input) {
    done
    skipped
    failed
    summary
    errors {
      ...FlxSetupErrors
    }
  }
}

fragment FlxSetupErrors on FlxUserError {
  code
  message
  field
}`},bu={id:`1641f892cadf8664b2298b4af2847db998d4c838826ebc0f08572a5ea648e637`,name:`FlxSetupOverview`,kind:`query`,plugin:`flx-setup`,document:`query FlxSetupOverview($search: String) {
  flxSetupOverview {
    connection {
      ...FlxSetupConnectionFields
    }
    tabs(search: $search) {
      tab
      label
      count
      updates
    }
    updateCount
    autoCheck
    failingSources {
      name
      error
    }
    backup {
      ready
      installed
      activatable
      installable
    }
    backupUrl
    settingsUrl
    wordpressUpdatesUrl
    canManageSources
  }
}

fragment FlxSetupConnectionFields on FlxSetupConnection {
  state
  title
  message
  host
  site
  checked {
    iso
    label
    relative
  }
  checkedLabel
  backingOff
  hasKey
  keyFromConfig
  packageCount
  updateCount
}`},xu={id:`e8e1935e414a5f61d5841b22119e7874da774b8e7905d19e76333469f34eff77`,name:`FlxSetupPackages`,kind:`query`,plugin:`flx-setup`,document:`query FlxSetupPackages($tab: FlxSetupPackageTab, $search: String, $onlyUpdates: Boolean, $first: Int = 200, $after: String) {
  flxSetupPackages(
    tab: $tab
    search: $search
    onlyUpdates: $onlyUpdates
    first: $first
    after: $after
  ) {
    nodes {
      ...FlxSetupPackageRow
    }
    pageInfo {
      hasNextPage
      endCursor
    }
    totalCount
  }
}

fragment FlxSetupPackageRow on FlxSetupPackage {
  key
  group
  kind
  id
  name
  subtitle
  author
  state
  installed
  latest
  released {
    iso
    label
    relative
  }
  active
  iconUrl
  tags {
    label
    kind
  }
  category
  sourceName
  showSource
  sourceCount
  sourceNote
  requires {
    slug
    name
    state
    flux
  }
  autoUpdate {
    mode
    type
    id
    canChange
  }
  canUpdate
  canInstall
  canManage
  canChangeVersion
  versions {
    version
    older
    released {
      iso
      label
    }
  }
  description
  website
  images
  info {
    label
    value
  }
}`},Su={id:`91629093982ae065468fb3f63497bc77ac4c8950e085938617acebb155eb692e`,name:`FlxSetupPlan`,kind:`query`,plugin:`flx-setup`,document:`query FlxSetupPlan($slugs: [String!], $wpKeys: [String!], $all: Boolean, $activate: Boolean) {
  flxSetupPlan(slugs: $slugs, wpKeys: $wpKeys, all: $all, activate: $activate) {
    kind
    slug
    id
    name
    why
    version
  }
}`},Cu={id:`13601d223ea5750b69ce6ef618d6247ba9e8437f8ab45c9296675c212511069f`,name:`FlxSetupPresetApply`,kind:`mutation`,plugin:`flx-setup`,document:`mutation FlxSetupPresetApply($input: FlxSetupPresetApplyInput!) {
  flxSetupPresetApply(input: $input) {
    message
    written
    kept
    remaining
    restored
    skipped
    run
    problems
    finished
    done
    total
    errors {
      ...FlxSetupErrors
    }
  }
}

fragment FlxSetupErrors on FlxUserError {
  code
  message
  field
}`},wu={id:`5356f5f6568ca9d817e4b02d48c170c46110f749a3773832f060ff1efd05aa2b`,name:`FlxSetupPresetContinue`,kind:`mutation`,plugin:`flx-setup`,document:`mutation FlxSetupPresetContinue($input: FlxSetupPresetContinueInput!) {
  flxSetupPresetContinue(input: $input) {
    message
    written
    kept
    remaining
    restored
    skipped
    run
    problems
    finished
    done
    total
    errors {
      ...FlxSetupErrors
    }
  }
}

fragment FlxSetupErrors on FlxUserError {
  code
  message
  field
}`},Tu={id:`3d97d19739729fa0b604d0341d967e13ad7cd54842315f78e154a6e8e12d95df`,name:`FlxSetupPresetHistory`,kind:`query`,plugin:`flx-setup`,document:`query FlxSetupPresetHistory($page: Int) {
  flxSetupPresetHistory(page: $page) {
    total
    page
    pages
    rows {
      at
      kind
      action
      title
      preset
      source
      user
      run
      canUndo
      counts {
        status
        label
        count
      }
    }
  }
}`},Eu={id:`efe8e9398c1d10a2a810bf96922119d0c8fc8229e5659fe5313ba96a4af8b8ed`,name:`FlxSetupPresetImport`,kind:`mutation`,plugin:`flx-setup`,document:`mutation FlxSetupPresetImport($input: FlxSetupPresetImportInput!) {
  flxSetupPresetImport(input: $input) {
    id
    message
    errors {
      ...FlxSetupErrors
    }
  }
}

fragment FlxSetupErrors on FlxUserError {
  code
  message
  field
}`},Du={id:`98f5a6ce8fd1aa12039ee23c93a600492168814616834784109b920ba0dd23ac`,name:`FlxSetupPresetPatchReject`,kind:`mutation`,plugin:`flx-setup`,document:`mutation FlxSetupPresetPatchReject($input: FlxSetupPresetPatchRejectInput!) {
  flxSetupPresetPatchReject(input: $input) {
    ok
    errors {
      ...FlxSetupErrors
    }
  }
}

fragment FlxSetupErrors on FlxUserError {
  code
  message
  field
}`},Ou={id:`a2ae79c9c8491b7b24bf139af29e65a2c8f6743938147a902c4c594467e91644`,name:`FlxSetupPresetPreview`,kind:`query`,plugin:`flx-setup`,document:`query FlxSetupPresetPreview($kind: FlxSetupPresetKind!, $id: String!, $update: String, $mode: FlxSetupPresetMode, $same: Boolean, $pages: [FlxSetupPresetPageInput!], $siteData: Boolean, $variant: String) {
  flxSetupPresetPreview(
    kind: $kind
    id: $id
    update: $update
    mode: $mode
    same: $same
    pages: $pages
    siteData: $siteData
    variant: $variant
  ) {
    title
    mode
    counts {
      add
      change
      manual
      keep
      same
    }
    warnings
    groups {
      key
      label
      rows {
        target
        parent
        what
        detail
        status
        note
        canPreview
        old {
          ...FlxSetupPresetValueFields
        }
        new {
          ...FlxSetupPresetValueFields
        }
      }
    }
    pages {
      key
      title
      purpose
      mode
      pageId
      page
      reason
    }
    sitePages {
      id
      title
      path
      status
    }
    details {
      label
      value
      source
    }
    base
  }
}

fragment FlxSetupPresetValueFields on FlxSetupPresetValue {
  kind
  text
  truncated
  colors {
    name
    value
  }
  image
}`},ku={id:`967477a5c060e4c9e54873eb4b7c0fd5e0286b364ad4a536806f465d8be500ac`,name:`FlxSetupPresetPreviewLink`,kind:`mutation`,plugin:`flx-setup`,document:`mutation FlxSetupPresetPreviewLink($input: FlxSetupPresetPreviewLinkInput!) {
  flxSetupPresetPreviewLink(input: $input) {
    after
    before
    errors {
      ...FlxSetupErrors
    }
  }
}

fragment FlxSetupErrors on FlxUserError {
  code
  message
  field
}`},Au={id:`71fa1a206556564bb1a58b7c54fd86e33443f7a60350626e19902f71435bf80c`,name:`FlxSetupPresetRemove`,kind:`mutation`,plugin:`flx-setup`,document:`mutation FlxSetupPresetRemove($input: FlxSetupPresetRemoveInput!) {
  flxSetupPresetRemove(input: $input) {
    message
    written
    kept
    remaining
    restored
    skipped
    run
    problems
    finished
    done
    total
    errors {
      ...FlxSetupErrors
    }
  }
}

fragment FlxSetupErrors on FlxUserError {
  code
  message
  field
}`},ju={id:`4e4e3859d4df66c31b237dbb41cdfe6d5eb1bd855ead5a56beb631f12a31fd93`,name:`FlxSetupPresetRequirements`,kind:`mutation`,plugin:`flx-setup`,document:`mutation FlxSetupPresetRequirements($input: FlxSetupPresetRequirementsInput!) {
  flxSetupPresetRequirements(input: $input) {
    lines {
      ok
      text
    }
    errors {
      ...FlxSetupErrors
    }
  }
}

fragment FlxSetupErrors on FlxUserError {
  code
  message
  field
}`},Mu={id:`08a78fd32f62346cd7d7eb696f7c3c9a1bdfdca6723287a0baaf5eaac69860b9`,name:`FlxSetupPresetRevert`,kind:`mutation`,plugin:`flx-setup`,document:`mutation FlxSetupPresetRevert($input: FlxSetupPresetRevertInput!) {
  flxSetupPresetRevert(input: $input) {
    message
    written
    kept
    remaining
    restored
    skipped
    run
    problems
    finished
    done
    total
    errors {
      ...FlxSetupErrors
    }
  }
}

fragment FlxSetupErrors on FlxUserError {
  code
  message
  field
}`},Nu={id:`191dc6abf421fd2e690ff1da1c45e6cfb456cb791eacc3bb2694edcca6bd03d7`,name:`FlxSetupPresets`,kind:`query`,plugin:`flx-setup`,document:`query FlxSetupPresets {
  flxSetupPresets {
    presets {
      id
      name
      description
      version
      error
      applied
      appliedAt
      queued
      missing
      missingPlugins
      updates {
        id
        title
        description
      }
      variants {
        id
        name
        description
        missingPlugins
        blocked
      }
      variant
      newContent
    }
    patches {
      id
      title
      source
      user
      client
      page
      at
    }
    unfinished {
      run
      title
      done
      total
      at
    }
    siteFilled
  }
}`},Pu={id:`082b2d78f6dbf77dcd2b9cdbb0ffa12950836b00c5e4de528ac3d53e3c2e1823`,name:`FlxSetupPresetSettingsSave`,kind:`mutation`,plugin:`flx-setup`,document:`mutation FlxSetupPresetSettingsSave($input: FlxSetupPresetSettingsSaveInput!) {
  flxSetupPresetSettingsSave(input: $input) {
    mcpDirect
    errors {
      ...FlxSetupErrors
    }
  }
}

fragment FlxSetupErrors on FlxUserError {
  code
  message
  field
}`},Fu={id:`2825bae5237df536badd896c39f396eccf5ff62ddaa21eddcbd9da362b094b6c`,name:`FlxSetupPresetTools`,kind:`query`,plugin:`flx-setup`,document:`query FlxSetupPresetTools {
  flxSetupPresetTools {
    sections {
      key
      label
    }
    exportUrl
    mcpDirect
  }
}`},Iu={id:`26b3b06dfc274057ccf7e6aac757ff107be89792dcbc55eb2d9f257d2101038c`,name:`FlxSetupPresetUpdateSkip`,kind:`mutation`,plugin:`flx-setup`,document:`mutation FlxSetupPresetUpdateSkip($input: FlxSetupPresetUpdateSkipInput!) {
  flxSetupPresetUpdateSkip(input: $input) {
    ok
    errors {
      ...FlxSetupErrors
    }
  }
}

fragment FlxSetupErrors on FlxUserError {
  code
  message
  field
}`},Lu={id:`a40e286acb77bd1d9b9aef39af3c5b3e92cd35776d343b7d9c64d0b1eb828207`,name:`FlxSetupProfile`,kind:`query`,plugin:`flx-setup`,document:`query FlxSetupProfile {
  flxSetupProfile {
    ...FlxSetupProfileFields
  }
}

fragment FlxSetupProfileFields on FlxSetupProfileField {
  key
  label
  kind
  value
  items {
    key
    value
  }
  image
}`},Ru={id:`971233aa4f2340142c84bec0ea23f5ca6730749a65de60ffea6c1c998285f0c5`,name:`FlxSetupProfileSave`,kind:`mutation`,plugin:`flx-setup`,document:`mutation FlxSetupProfileSave($input: FlxSetupProfileSaveInput!) {
  flxSetupProfileSave(input: $input) {
    fields {
      ...FlxSetupProfileFields
    }
    errors {
      ...FlxSetupErrors
    }
  }
}

fragment FlxSetupErrors on FlxUserError {
  code
  message
  field
}

fragment FlxSetupProfileFields on FlxSetupProfileField {
  key
  label
  kind
  value
  items {
    key
    value
  }
  image
}`},zu={id:`20b2e2929728ec932fd886ce76780a3b35a35fc0045391ff82428916aa37984b`,name:`FlxSetupRetentionSave`,kind:`mutation`,plugin:`flx-setup`,document:`mutation FlxSetupRetentionSave($input: FlxSetupRetentionSaveInput!) {
  flxSetupRetentionSave(input: $input) {
    deleted
    retention {
      ...FlxSetupRetentionFields
    }
    errors {
      ...FlxSetupErrors
    }
  }
}

fragment FlxSetupErrors on FlxUserError {
  code
  message
  field
}

fragment FlxSetupRetentionFields on FlxSetupRetention {
  available
  days
  choices
  count
  size
  settingsUrl
}`},Bu={id:`33e46578e9a32d1bff6a6ad7f8785580eb6208cbc4b806543fc964bf1a3048f7`,name:`FlxSetupSettingsSave`,kind:`mutation`,plugin:`flx-setup`,document:`mutation FlxSetupSettingsSave($input: FlxSetupSettingsSaveInput!) {
  flxSetupSettingsSave(input: $input) {
    settings {
      ...FlxSetupSettingsFields
    }
    connection {
      ...FlxSetupConnectionFields
    }
    sources {
      ...FlxSetupSourceFields
    }
    errors {
      ...FlxSetupErrors
    }
  }
}

fragment FlxSetupConnectionFields on FlxSetupConnection {
  state
  title
  message
  host
  site
  checked {
    iso
    label
    relative
  }
  checkedLabel
  backingOff
  hasKey
  keyFromConfig
  packageCount
  updateCount
}

fragment FlxSetupErrors on FlxUserError {
  code
  message
  field
}

fragment FlxSetupSettingsFields on FlxSetupSettings {
  server
  defaultServer
  serverFromConfig
  effectiveServer
  hasKey
  keyFromConfig
  auto
  health
  usageAvailable
  usage
  legal {
    kvkk
    privacy
    terms
  }
}

fragment FlxSetupSourceFields on FlxSetupSource {
  id
  name
  url
  type
  main
  enabled
  hasKey
  state
  message
  packageCount
  canMoveUp
}`},Vu={id:`052df4f53731f34a4e2d4dfb020e3fd765d0f5cb61ce64dab3024d5adcdaceed`,name:`FlxSetupSettingsScreen`,kind:`query`,plugin:`flx-setup`,document:`query FlxSetupSettingsScreen {
  flxSetupSettings {
    ...FlxSetupSettingsFields
  }
  flxSetupConnection {
    ...FlxSetupConnectionFields
  }
  flxSetupSources {
    ...FlxSetupSourceFields
  }
  flxSetupCloud {
    ...FlxSetupCloudFields
  }
  flxSetupTelemetry {
    ...FlxSetupTelemetryFields
  }
  flxSetupGraphqlStatus {
    state
    version
    phpVersion
    phpMin
    phpOk
    actionUrl
    actionLabel
  }
}

fragment FlxSetupCloudFields on FlxSetupCloud {
  connected
  title
  text
  note
  error
  manageUrl
  postUrl
  flash
  flashType
  hidden
  hideDays
  actions {
    action
    label
    nonce
    kind
  }
}

fragment FlxSetupConnectionFields on FlxSetupConnection {
  state
  title
  message
  host
  site
  checked {
    iso
    label
    relative
  }
  checkedLabel
  backingOff
  hasKey
  keyFromConfig
  packageCount
  updateCount
}

fragment FlxSetupSettingsFields on FlxSetupSettings {
  server
  defaultServer
  serverFromConfig
  effectiveServer
  hasKey
  keyFromConfig
  auto
  health
  usageAvailable
  usage
  legal {
    kvkk
    privacy
    terms
  }
}

fragment FlxSetupSourceFields on FlxSetupSource {
  id
  name
  url
  type
  main
  enabled
  hasKey
  state
  message
  packageCount
  canMoveUp
}

fragment FlxSetupTelemetryFields on FlxSetupTelemetry {
  enabled
  status
  url
  defaultUrl
  payload
  options {
    id
    title
    text
    label
    on
  }
}`},Hu={id:`f8f67e0723c3045d9ba05b6454009c8f931f5f3a6a25a5680ccb8e478d3b2f3e`,name:`FlxSetupSourceAdd`,kind:`mutation`,plugin:`flx-setup`,document:`mutation FlxSetupSourceAdd($input: FlxSetupSourceAddInput!) {
  flxSetupSourceAdd(input: $input) {
    sources {
      ...FlxSetupSourceFields
    }
    errors {
      ...FlxSetupErrors
    }
  }
}

fragment FlxSetupErrors on FlxUserError {
  code
  message
  field
}

fragment FlxSetupSourceFields on FlxSetupSource {
  id
  name
  url
  type
  main
  enabled
  hasKey
  state
  message
  packageCount
  canMoveUp
}`},Uu={id:`758bf6b4e9d2b43b0a4a2613eb688c94c8b73f0dd94f8e6efafd99fb74d5aa06`,name:`FlxSetupSourceChange`,kind:`mutation`,plugin:`flx-setup`,document:`mutation FlxSetupSourceChange($input: FlxSetupSourceChangeInput!) {
  flxSetupSourceChange(input: $input) {
    sources {
      ...FlxSetupSourceFields
    }
    errors {
      ...FlxSetupErrors
    }
  }
}

fragment FlxSetupErrors on FlxUserError {
  code
  message
  field
}

fragment FlxSetupSourceFields on FlxSetupSource {
  id
  name
  url
  type
  main
  enabled
  hasKey
  state
  message
  packageCount
  canMoveUp
}`},Wu={id:`562e895123bcf4698f2e0b64d5f322aeecdf71358e7d66ef3677e3ed3e190a89`,name:`FlxSetupStepRun`,kind:`mutation`,plugin:`flx-setup`,document:`mutation FlxSetupStepRun($input: FlxSetupStepRunInput!) {
  flxSetupStepRun(input: $input) {
    ok
    lines {
      ok
      text
    }
    pendingCount
    package {
      ...FlxSetupPackageRow
    }
    errors {
      ...FlxSetupErrors
    }
  }
}

fragment FlxSetupErrors on FlxUserError {
  code
  message
  field
}

fragment FlxSetupPackageRow on FlxSetupPackage {
  key
  group
  kind
  id
  name
  subtitle
  author
  state
  installed
  latest
  released {
    iso
    label
    relative
  }
  active
  iconUrl
  tags {
    label
    kind
  }
  category
  sourceName
  showSource
  sourceCount
  sourceNote
  requires {
    slug
    name
    state
    flux
  }
  autoUpdate {
    mode
    type
    id
    canChange
  }
  canUpdate
  canInstall
  canManage
  canChangeVersion
  versions {
    version
    older
    released {
      iso
      label
    }
  }
  description
  website
  images
  info {
    label
    value
  }
}`},Gu={id:`576a0c4f97f5e18773e557431f7c7575aa370ef63d63c8aca818590588e52929`,name:`FlxSetupTelemetrySave`,kind:`mutation`,plugin:`flx-setup`,document:`mutation FlxSetupTelemetrySave($input: FlxSetupTelemetrySaveInput!) {
  flxSetupTelemetrySave(input: $input) {
    sent
    telemetry {
      ...FlxSetupTelemetryFields
    }
    errors {
      ...FlxSetupErrors
    }
  }
}

fragment FlxSetupErrors on FlxUserError {
  code
  message
  field
}

fragment FlxSetupTelemetryFields on FlxSetupTelemetry {
  enabled
  status
  url
  defaultUrl
  payload
  options {
    id
    title
    text
    label
    on
  }
}`},Ku={id:`347379152164bed3e9f52cc0d5f09434ac909bd88f391f94b50a6654fc38d6e5`,name:`FlxSetupWizard`,kind:`query`,plugin:`flx-setup`,document:`query FlxSetupWizard {
  flxSetupWizard {
    siteName
    tagline
    host
    termsAccepted
    usageData
    legal {
      terms
      privacy
      kvkk
    }
    offline
    connectionError
    hasTheme
    themeIcon
    setupIcon
    logo
    canUpload
    packages {
      slug
      name
      desc
      recommended
      icon
      thumb
      active
      core
      group
    }
    core {
      key
      slugs
      name
      desc
      art
      solo
    }
    groups {
      key
      name
      lead
    }
    presets {
      id
      name
      desc
      package
      needsTheme
    }
    styles {
      key
      name
      desc
      primary
      primaryDark
      accent
      tint
      tintSoft
      line
      ink
    }
    pages {
      key
      title
    }
    nextSteps {
      slug
      title
      text
      where
      url
      icon
    }
    homeUrl
    dashboardUrl
    packagesUrl
  }
}`},qu={id:`eed0539d1b32370cf929066afd39ccd6f584fe9910c15c972649d9ba67cef183`,name:`FlxSetupWizardLogo`,kind:`mutation`,plugin:`flx-setup`,document:`mutation FlxSetupWizardLogo($input: FlxSetupWizardLogoInput!) {
  flxSetupWizardLogo(input: $input) {
    attachmentId
    url
    errors {
      ...FlxSetupErrors
    }
  }
}

fragment FlxSetupErrors on FlxUserError {
  code
  message
  field
}`},Ju={id:`63c94613b9a30436060273eae019ce3a71634e0530605de00259d13af5fc9c08`,name:`FlxSetupWizardReport`,kind:`mutation`,plugin:`flx-setup`,document:`mutation FlxSetupWizardReport($input: FlxSetupWizardReportInput!) {
  flxSetupWizardReport(input: $input) {
    stored
    errors {
      ...FlxSetupErrors
    }
  }
}

fragment FlxSetupErrors on FlxUserError {
  code
  message
  field
}`},Yu={id:`dc049ead979bd6ac985d46315a37d118f05de447075835e4c654b1da8ac0618d`,name:`FlxSetupWizardStep`,kind:`mutation`,plugin:`flx-setup`,document:`mutation FlxSetupWizardStep($input: FlxSetupWizardStepInput!) {
  flxSetupWizardStep(input: $input) {
    ok
    lines {
      ok
      text
    }
    pages
    errors {
      ...FlxSetupErrors
    }
  }
}

fragment FlxSetupErrors on FlxUserError {
  code
  message
  field
}`},Xu={id:`40d6a3c44e7fc13ce452eb000c89a9737041cef48cc4fef8c2519e1dc9e90c2d`,name:`FlxSetupWizardUpdates`,kind:`mutation`,plugin:`flx-setup`,document:`mutation FlxSetupWizardUpdates {
  flxSetupWizardUpdates(input: {  }) {
    ok
    error
    items {
      slug
      name
      from
      to
      icon
      self
    }
    errors {
      ...FlxSetupErrors
    }
  }
}

fragment FlxSetupErrors on FlxUserError {
  code
  message
  field
}`},Zu={id:`ac5bddd734508bac19a20d5d020bdbd2ec57e3dd9b351b65d12e009a3cf72068`,name:`FlxSocialAccountDelete`,kind:`mutation`,plugin:`flx-social`,document:`mutation FlxSocialAccountDelete($input: FlxSocialAccountDeleteInput!) {
  flxSocialAccountDelete(input: $input) {
    deletedId
    errors {
      code
      message
      field
    }
  }
}`},Qu={id:`9bec0a5cfe1a3cb3321b0913feb2586f8948d0fb81cdfa85c46c0d6c1d380492`,name:`FlxSocialAccountRefresh`,kind:`mutation`,plugin:`flx-social`,document:`mutation FlxSocialAccountRefresh($input: FlxSocialAccountRefreshInput!) {
  flxSocialAccountRefresh(input: $input) {
    account {
      ...FlxSocialAccountRow
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxSocialAccountRow on FlxSocialAccount {
  id
  databaseId
  provider
  via
  network
  name
  username
  avatar
  status
  expires {
    timestamp
  }
  kind
  premium
  lastError
  boards {
    id
    name
  }
  groups {
    id
    name
  }
  playlists {
    id
    name
  }
  caps {
    ...FlxSocialCapsFields
  }
}

fragment FlxSocialCapsFields on FlxSocialCaps {
  text
  image
  video
  gif
  maxText
  maxImages
  maxVideos
  mix
  needsMedia
  edit
  delete
  comment
  metrics
  options
}`},$u={id:`fb8b8e12765fec1841e78ad598cbabafad6ad06e26ae41571b78081081bb35d0`,name:`FlxSocialAccountReorder`,kind:`mutation`,plugin:`flx-social`,document:`mutation FlxSocialAccountReorder($input: FlxSocialAccountReorderInput!) {
  flxSocialAccountReorder(input: $input) {
    accounts {
      ...FlxSocialAccountRow
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxSocialAccountRow on FlxSocialAccount {
  id
  databaseId
  provider
  via
  network
  name
  username
  avatar
  status
  expires {
    timestamp
  }
  kind
  premium
  lastError
  boards {
    id
    name
  }
  groups {
    id
    name
  }
  playlists {
    id
    name
  }
  caps {
    ...FlxSocialCapsFields
  }
}

fragment FlxSocialCapsFields on FlxSocialCaps {
  text
  image
  video
  gif
  maxText
  maxImages
  maxVideos
  mix
  needsMedia
  edit
  delete
  comment
  metrics
  options
}`},ed={id:`ddde3fb7af5fc653690c8d162de6a4a70f367d608c25e10e234f43d2b2eeeecb`,name:`FlxSocialAccountUpdate`,kind:`mutation`,plugin:`flx-social`,document:`mutation FlxSocialAccountUpdate($input: FlxSocialAccountUpdateInput!) {
  flxSocialAccountUpdate(input: $input) {
    account {
      ...FlxSocialAccountRow
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxSocialAccountRow on FlxSocialAccount {
  id
  databaseId
  provider
  via
  network
  name
  username
  avatar
  status
  expires {
    timestamp
  }
  kind
  premium
  lastError
  boards {
    id
    name
  }
  groups {
    id
    name
  }
  playlists {
    id
    name
  }
  caps {
    ...FlxSocialCapsFields
  }
}

fragment FlxSocialCapsFields on FlxSocialCaps {
  text
  image
  video
  gif
  maxText
  maxImages
  maxVideos
  mix
  needsMedia
  edit
  delete
  comment
  metrics
  options
}`},td={id:`3d420b1c8992d44b15a62c551e463f57a3ff6e9cb8a480d28e5ba6d956724b5a`,name:`FlxSocialAiWrite`,kind:`mutation`,plugin:`flx-social`,document:`mutation FlxSocialAiWrite($input: FlxSocialAiWriteInput!) {
  flxSocialAiWrite(input: $input) {
    text
    texts {
      provider
      text
    }
    errors {
      code
      message
      field
    }
  }
}`},nd={id:`d152736fe8890c423eaa3d4481b02a64c2827c46b46be9b2f4111b313b3411e3`,name:`FlxSocialAppUpdate`,kind:`mutation`,plugin:`flx-social`,document:`mutation FlxSocialAppUpdate($input: FlxSocialAppUpdateInput!) {
  flxSocialAppUpdate(input: $input) {
    apps {
      id
      ready
      fields {
        key
        label
        secret
        value
        isSet
        placeholder
        optional
      }
    }
    errors {
      code
      message
      field
    }
  }
}`},rd={id:`777e5e347a4e283420534a0c3123fcc967ba15ca3e8799e50a3dfd4105fdde68`,name:`FlxSocialBoot`,kind:`query`,plugin:`flx-social`,document:`query FlxSocialBoot {
  flxSocialConfig {
    userId
    userName
    canPublish
    canManage
    canUpload
    ai
    studio
    approval
    signature
    xTier
    timezone
    tzOffset
    weekStart
    version
    networks {
      id
      label
      color
      caps {
        ...FlxSocialCapsFields
      }
    }
  }
  flxSocialAccounts {
    ...FlxSocialAccountRow
  }
  flxSocialCounts {
    pending
    scheduled
    failed
    due
  }
}

fragment FlxSocialAccountRow on FlxSocialAccount {
  id
  databaseId
  provider
  via
  network
  name
  username
  avatar
  status
  expires {
    timestamp
  }
  kind
  premium
  lastError
  boards {
    id
    name
  }
  groups {
    id
    name
  }
  playlists {
    id
    name
  }
  caps {
    ...FlxSocialCapsFields
  }
}

fragment FlxSocialCapsFields on FlxSocialCaps {
  text
  image
  video
  gif
  maxText
  maxImages
  maxVideos
  mix
  needsMedia
  edit
  delete
  comment
  metrics
  options
}`},id={id:`7a97a59e91842fa3a8db49e219db99e0cc8df12bccaf04637a5cb01abd82b25f`,name:`FlxSocialConnectUrl`,kind:`query`,plugin:`flx-social`,document:`query FlxSocialConnectUrl($for: String!) {
  flxSocialConnectUrl(for: $for)
}`},ad={id:`cefaf931508b3dfca6c7addc0f5c6e7e55091746577f16dcb1de6270fa7606ce`,name:`FlxSocialCounts`,kind:`query`,plugin:`flx-social`,document:`query FlxSocialCounts {
  flxSocialCounts {
    pending
    scheduled
    failed
    due
  }
}`},od={id:`05849f5c15939169ff6d203b2ef91e4c8467f528073099294c6c4799af4422fe`,name:`FlxSocialLog`,kind:`query`,plugin:`flx-social`,document:`query FlxSocialLog {
  flxSocialLog {
    databaseId
    time {
      timestamp
    }
    level
    accountId
    message
  }
}`},sd={id:`ef5f39879b17171c3946b6fe7f72b3ec1a072e805cecc6ab5ead805f804ffd5d`,name:`FlxSocialMedia`,kind:`query`,plugin:`flx-social`,document:`query FlxSocialMedia($ids: [Int!], $search: String, $page: Int) {
  flxSocialMedia(ids: $ids, search: $search, page: $page) {
    pages
    items {
      ...FlxSocialMediaRow
    }
  }
}

fragment FlxSocialMediaRow on FlxSocialMedia {
  databaseId
  url
  kind
  mime
  bytes
  width
  height
  duration
  thumb
  name
  alt
}`},cd={id:`65c5355402f955e3c229ad9d455e6c81023d21f910725625c69d71b1676e95c6`,name:`FlxSocialMediaAdd`,kind:`mutation`,plugin:`flx-social`,document:`mutation FlxSocialMediaAdd($input: FlxSocialMediaAddInput!) {
  flxSocialMediaAdd(input: $input) {
    media {
      ...FlxSocialMediaRow
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxSocialMediaRow on FlxSocialMedia {
  databaseId
  url
  kind
  mime
  bytes
  width
  height
  duration
  thumb
  name
  alt
}`},ld={id:`6be8bb6227b0ea3f5fb3a6b4cf402977622023b1544fde917e0bd16c72506afd`,name:`FlxSocialMediaImport`,kind:`mutation`,plugin:`flx-social`,document:`mutation FlxSocialMediaImport($input: FlxSocialMediaImportInput!) {
  flxSocialMediaImport(input: $input) {
    media {
      ...FlxSocialMediaRow
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxSocialMediaRow on FlxSocialMedia {
  databaseId
  url
  kind
  mime
  bytes
  width
  height
  duration
  thumb
  name
  alt
}`},ud={id:`49d13ea251d6ba3c949428495d7b23150b82dc82149f11d69f8d97617a790ddc`,name:`FlxSocialPost`,kind:`query`,plugin:`flx-social`,document:`query FlxSocialPost($id: ID!) {
  flxSocialPost(id: $id) {
    ...FlxSocialPostRow
  }
}

fragment FlxSocialCapsFields on FlxSocialCaps {
  text
  image
  video
  gif
  maxText
  maxImages
  maxVideos
  mix
  needsMedia
  edit
  delete
  comment
  metrics
  options
}

fragment FlxSocialMediaRow on FlxSocialMedia {
  databaseId
  url
  kind
  mime
  bytes
  width
  height
  duration
  thumb
  name
  alt
}

fragment FlxSocialOptionsFields on FlxSocialOptions {
  title
  link
  board
  privacy
  igType
  flxCategory
  playlist
  tiktokPrivacy
  gbpTopic
  gbpCta
  gbpCtaUrl
  waKind
  waTo
  firstComment
  liVisibility
  alt
  thumbUrl
  replySettings
  eventTitle
  eventStart
  eventEnd
  offerCode
  madeForKids
  notify
  shorts
  disableComment
  disableDuet
  disableStitch
  aiGenerated
  brandContent
  brandOrganic
  shareToFeed
  autoMusic
  tags
}

fragment FlxSocialPostRow on FlxSocialPost {
  id
  databaseId
  status
  title
  content
  tags
  repeatDays
  source
  note
  author
  authorId
  approvedBy
  approver
  media {
    ...FlxSocialMediaRow
  }
  scheduledAt {
    timestamp
    label
  }
  publishedAt {
    timestamp
    label
  }
  created {
    timestamp
  }
  updated {
    timestamp
  }
  targets {
    ...FlxSocialTargetRow
  }
}

fragment FlxSocialTargetRow on FlxSocialTarget {
  id
  databaseId
  accountId
  provider
  account
  avatar
  status
  remoteUrl
  error
  publishedAt {
    timestamp
    label
  }
  metrics {
    views
    impressions
    reach
    clicks
    likes
    comments
    shares
    saves
  }
  caps {
    ...FlxSocialCapsFields
  }
  content
  media {
    ...FlxSocialMediaRow
  }
  options {
    ...FlxSocialOptionsFields
  }
}`},dd={id:`388364e8287f2641088a872f4aea7af305bf92b3fbc1902174cd7250fc7cc135`,name:`FlxSocialPostAct`,kind:`mutation`,plugin:`flx-social`,document:`mutation FlxSocialPostAct($input: FlxSocialPostActInput!) {
  flxSocialPostAct(input: $input) {
    post {
      ...FlxSocialPostRow
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxSocialCapsFields on FlxSocialCaps {
  text
  image
  video
  gif
  maxText
  maxImages
  maxVideos
  mix
  needsMedia
  edit
  delete
  comment
  metrics
  options
}

fragment FlxSocialMediaRow on FlxSocialMedia {
  databaseId
  url
  kind
  mime
  bytes
  width
  height
  duration
  thumb
  name
  alt
}

fragment FlxSocialOptionsFields on FlxSocialOptions {
  title
  link
  board
  privacy
  igType
  flxCategory
  playlist
  tiktokPrivacy
  gbpTopic
  gbpCta
  gbpCtaUrl
  waKind
  waTo
  firstComment
  liVisibility
  alt
  thumbUrl
  replySettings
  eventTitle
  eventStart
  eventEnd
  offerCode
  madeForKids
  notify
  shorts
  disableComment
  disableDuet
  disableStitch
  aiGenerated
  brandContent
  brandOrganic
  shareToFeed
  autoMusic
  tags
}

fragment FlxSocialPostRow on FlxSocialPost {
  id
  databaseId
  status
  title
  content
  tags
  repeatDays
  source
  note
  author
  authorId
  approvedBy
  approver
  media {
    ...FlxSocialMediaRow
  }
  scheduledAt {
    timestamp
    label
  }
  publishedAt {
    timestamp
    label
  }
  created {
    timestamp
  }
  updated {
    timestamp
  }
  targets {
    ...FlxSocialTargetRow
  }
}

fragment FlxSocialTargetRow on FlxSocialTarget {
  id
  databaseId
  accountId
  provider
  account
  avatar
  status
  remoteUrl
  error
  publishedAt {
    timestamp
    label
  }
  metrics {
    views
    impressions
    reach
    clicks
    likes
    comments
    shares
    saves
  }
  caps {
    ...FlxSocialCapsFields
  }
  content
  media {
    ...FlxSocialMediaRow
  }
  options {
    ...FlxSocialOptionsFields
  }
}`},fd={id:`9198337975631125c80b4d3144ff8c95c87f78bcced0a1239a914dfec0fe9053`,name:`FlxSocialPostBulkAct`,kind:`mutation`,plugin:`flx-social`,document:`mutation FlxSocialPostBulkAct($input: FlxSocialPostBulkActInput!) {
  flxSocialPostBulkAct(input: $input) {
    done
    issues
    errors {
      code
      message
      field
    }
  }
}`},pd={id:`31a54351b6cb758adbcc7c6f950ac0c102161d87bd90e37f62dc258f62dcf813`,name:`FlxSocialPostCreate`,kind:`mutation`,plugin:`flx-social`,document:`mutation FlxSocialPostCreate($input: FlxSocialPostCreateInput!) {
  flxSocialPostCreate(input: $input) {
    post {
      ...FlxSocialPostRow
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxSocialCapsFields on FlxSocialCaps {
  text
  image
  video
  gif
  maxText
  maxImages
  maxVideos
  mix
  needsMedia
  edit
  delete
  comment
  metrics
  options
}

fragment FlxSocialMediaRow on FlxSocialMedia {
  databaseId
  url
  kind
  mime
  bytes
  width
  height
  duration
  thumb
  name
  alt
}

fragment FlxSocialOptionsFields on FlxSocialOptions {
  title
  link
  board
  privacy
  igType
  flxCategory
  playlist
  tiktokPrivacy
  gbpTopic
  gbpCta
  gbpCtaUrl
  waKind
  waTo
  firstComment
  liVisibility
  alt
  thumbUrl
  replySettings
  eventTitle
  eventStart
  eventEnd
  offerCode
  madeForKids
  notify
  shorts
  disableComment
  disableDuet
  disableStitch
  aiGenerated
  brandContent
  brandOrganic
  shareToFeed
  autoMusic
  tags
}

fragment FlxSocialPostRow on FlxSocialPost {
  id
  databaseId
  status
  title
  content
  tags
  repeatDays
  source
  note
  author
  authorId
  approvedBy
  approver
  media {
    ...FlxSocialMediaRow
  }
  scheduledAt {
    timestamp
    label
  }
  publishedAt {
    timestamp
    label
  }
  created {
    timestamp
  }
  updated {
    timestamp
  }
  targets {
    ...FlxSocialTargetRow
  }
}

fragment FlxSocialTargetRow on FlxSocialTarget {
  id
  databaseId
  accountId
  provider
  account
  avatar
  status
  remoteUrl
  error
  publishedAt {
    timestamp
    label
  }
  metrics {
    views
    impressions
    reach
    clicks
    likes
    comments
    shares
    saves
  }
  caps {
    ...FlxSocialCapsFields
  }
  content
  media {
    ...FlxSocialMediaRow
  }
  options {
    ...FlxSocialOptionsFields
  }
}`},md={id:`501365bb59297864329d808e41b73469e0fca66f789c2838584ee8464787ae48`,name:`FlxSocialPostDelete`,kind:`mutation`,plugin:`flx-social`,document:`mutation FlxSocialPostDelete($input: FlxSocialPostDeleteInput!) {
  flxSocialPostDelete(input: $input) {
    deletedId
    errors {
      code
      message
      field
    }
  }
}`},hd={id:`4718d7a888ecd7b30cca1812fff5abf3b1ce2ee79419c7421b742582da5914e5`,name:`FlxSocialPostDuplicate`,kind:`mutation`,plugin:`flx-social`,document:`mutation FlxSocialPostDuplicate($input: FlxSocialPostDuplicateInput!) {
  flxSocialPostDuplicate(input: $input) {
    post {
      ...FlxSocialPostRow
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxSocialCapsFields on FlxSocialCaps {
  text
  image
  video
  gif
  maxText
  maxImages
  maxVideos
  mix
  needsMedia
  edit
  delete
  comment
  metrics
  options
}

fragment FlxSocialMediaRow on FlxSocialMedia {
  databaseId
  url
  kind
  mime
  bytes
  width
  height
  duration
  thumb
  name
  alt
}

fragment FlxSocialOptionsFields on FlxSocialOptions {
  title
  link
  board
  privacy
  igType
  flxCategory
  playlist
  tiktokPrivacy
  gbpTopic
  gbpCta
  gbpCtaUrl
  waKind
  waTo
  firstComment
  liVisibility
  alt
  thumbUrl
  replySettings
  eventTitle
  eventStart
  eventEnd
  offerCode
  madeForKids
  notify
  shorts
  disableComment
  disableDuet
  disableStitch
  aiGenerated
  brandContent
  brandOrganic
  shareToFeed
  autoMusic
  tags
}

fragment FlxSocialPostRow on FlxSocialPost {
  id
  databaseId
  status
  title
  content
  tags
  repeatDays
  source
  note
  author
  authorId
  approvedBy
  approver
  media {
    ...FlxSocialMediaRow
  }
  scheduledAt {
    timestamp
    label
  }
  publishedAt {
    timestamp
    label
  }
  created {
    timestamp
  }
  updated {
    timestamp
  }
  targets {
    ...FlxSocialTargetRow
  }
}

fragment FlxSocialTargetRow on FlxSocialTarget {
  id
  databaseId
  accountId
  provider
  account
  avatar
  status
  remoteUrl
  error
  publishedAt {
    timestamp
    label
  }
  metrics {
    views
    impressions
    reach
    clicks
    likes
    comments
    shares
    saves
  }
  caps {
    ...FlxSocialCapsFields
  }
  content
  media {
    ...FlxSocialMediaRow
  }
  options {
    ...FlxSocialOptionsFields
  }
}`},gd={id:`ef0642f4a07e888d27914d928e8b3fd90f24901b71ccbe1016ec674ff168d509`,name:`FlxSocialPosts`,kind:`query`,plugin:`flx-social`,document:`query FlxSocialPosts($first: Int, $after: String, $status: [FlxSocialPostStatus!], $accountId: Int, $provider: String, $search: String, $tag: String, $mine: Boolean, $from: Int, $to: Int, $ascending: Boolean) {
  flxSocialPosts(
    first: $first
    after: $after
    status: $status
    accountId: $accountId
    provider: $provider
    search: $search
    tag: $tag
    mine: $mine
    from: $from
    to: $to
    ascending: $ascending
  ) {
    nodes {
      ...FlxSocialPostRow
    }
    pageInfo {
      hasNextPage
      endCursor
    }
    totalCount
  }
}

fragment FlxSocialCapsFields on FlxSocialCaps {
  text
  image
  video
  gif
  maxText
  maxImages
  maxVideos
  mix
  needsMedia
  edit
  delete
  comment
  metrics
  options
}

fragment FlxSocialMediaRow on FlxSocialMedia {
  databaseId
  url
  kind
  mime
  bytes
  width
  height
  duration
  thumb
  name
  alt
}

fragment FlxSocialOptionsFields on FlxSocialOptions {
  title
  link
  board
  privacy
  igType
  flxCategory
  playlist
  tiktokPrivacy
  gbpTopic
  gbpCta
  gbpCtaUrl
  waKind
  waTo
  firstComment
  liVisibility
  alt
  thumbUrl
  replySettings
  eventTitle
  eventStart
  eventEnd
  offerCode
  madeForKids
  notify
  shorts
  disableComment
  disableDuet
  disableStitch
  aiGenerated
  brandContent
  brandOrganic
  shareToFeed
  autoMusic
  tags
}

fragment FlxSocialPostRow on FlxSocialPost {
  id
  databaseId
  status
  title
  content
  tags
  repeatDays
  source
  note
  author
  authorId
  approvedBy
  approver
  media {
    ...FlxSocialMediaRow
  }
  scheduledAt {
    timestamp
    label
  }
  publishedAt {
    timestamp
    label
  }
  created {
    timestamp
  }
  updated {
    timestamp
  }
  targets {
    ...FlxSocialTargetRow
  }
}

fragment FlxSocialTargetRow on FlxSocialTarget {
  id
  databaseId
  accountId
  provider
  account
  avatar
  status
  remoteUrl
  error
  publishedAt {
    timestamp
    label
  }
  metrics {
    views
    impressions
    reach
    clicks
    likes
    comments
    shares
    saves
  }
  caps {
    ...FlxSocialCapsFields
  }
  content
  media {
    ...FlxSocialMediaRow
  }
  options {
    ...FlxSocialOptionsFields
  }
}`},_d={id:`5a744f9dda4fe5bf339e3771d1e4e9cf6dce066bc452017d3882738eb87af734`,name:`FlxSocialPostUpdate`,kind:`mutation`,plugin:`flx-social`,document:`mutation FlxSocialPostUpdate($input: FlxSocialPostUpdateInput!) {
  flxSocialPostUpdate(input: $input) {
    post {
      ...FlxSocialPostRow
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxSocialCapsFields on FlxSocialCaps {
  text
  image
  video
  gif
  maxText
  maxImages
  maxVideos
  mix
  needsMedia
  edit
  delete
  comment
  metrics
  options
}

fragment FlxSocialMediaRow on FlxSocialMedia {
  databaseId
  url
  kind
  mime
  bytes
  width
  height
  duration
  thumb
  name
  alt
}

fragment FlxSocialOptionsFields on FlxSocialOptions {
  title
  link
  board
  privacy
  igType
  flxCategory
  playlist
  tiktokPrivacy
  gbpTopic
  gbpCta
  gbpCtaUrl
  waKind
  waTo
  firstComment
  liVisibility
  alt
  thumbUrl
  replySettings
  eventTitle
  eventStart
  eventEnd
  offerCode
  madeForKids
  notify
  shorts
  disableComment
  disableDuet
  disableStitch
  aiGenerated
  brandContent
  brandOrganic
  shareToFeed
  autoMusic
  tags
}

fragment FlxSocialPostRow on FlxSocialPost {
  id
  databaseId
  status
  title
  content
  tags
  repeatDays
  source
  note
  author
  authorId
  approvedBy
  approver
  media {
    ...FlxSocialMediaRow
  }
  scheduledAt {
    timestamp
    label
  }
  publishedAt {
    timestamp
    label
  }
  created {
    timestamp
  }
  updated {
    timestamp
  }
  targets {
    ...FlxSocialTargetRow
  }
}

fragment FlxSocialTargetRow on FlxSocialTarget {
  id
  databaseId
  accountId
  provider
  account
  avatar
  status
  remoteUrl
  error
  publishedAt {
    timestamp
    label
  }
  metrics {
    views
    impressions
    reach
    clicks
    likes
    comments
    shares
    saves
  }
  caps {
    ...FlxSocialCapsFields
  }
  content
  media {
    ...FlxSocialMediaRow
  }
  options {
    ...FlxSocialOptionsFields
  }
}`},vd={id:`6a244ceffd24ffbaa730873fc84b76c1943f19b81f949f48ee591584d5450a38`,name:`FlxSocialSettings`,kind:`query`,plugin:`flx-social`,document:`query FlxSocialSettings {
  flxSocialSettings {
    approval
    signature
    utm
    metaVersion
    xTier
    xPremium
    xMonthLimit
    tiktokMode
    pinSandbox
    liOrg
    waConn
    xMonth
    tickUrl
    lastTick {
      timestamp
    }
    auto {
      enabled
      postTypes
      accounts
      template
      mode
      delay
      image
    }
    postTypes {
      id
      name
    }
    xTiers {
      id
      name
    }
    waChoices {
      id
      name
    }
  }
  flxSocialApps {
    id
    label
    console
    redirect
    help
    ready
    fields {
      key
      label
      secret
      value
      isSet
      placeholder
      optional
    }
    connect {
      for
      label
      provider
      local
    }
  }
}`},yd={id:`dc8548114e3ee4319fb5256091aa79de47ea2bf608ebc84792773869110d7c11`,name:`FlxSocialSettingsUpdate`,kind:`mutation`,plugin:`flx-social`,document:`mutation FlxSocialSettingsUpdate($input: FlxSocialSettingsUpdateInput!) {
  flxSocialSettingsUpdate(input: $input) {
    settings {
      approval
      signature
      xTier
      tickUrl
      auto {
        enabled
        postTypes
        accounts
        template
        mode
        delay
        image
      }
    }
    errors {
      code
      message
      field
    }
  }
}`},bd={id:`8c01c8b6d308ce0d20026cf63dccf6b34b36f0c7c02f4123132e7b9a48379b3f`,name:`FlxSocialStats`,kind:`query`,plugin:`flx-social`,document:`query FlxSocialStats($days: Int) {
  flxSocialStats(days: $days) {
    days
    lastMetrics {
      timestamp
    }
    totals {
      published
      failed
      scheduled
      pending
      drafts
      engagement
      views
      followers
      followersDelta
      successRate
    }
    byDay {
      day
      networks {
        provider
        count
      }
    }
    byNetwork {
      provider
      published
      failed
      engagement
      views
    }
    followers {
      accountId
      name
      provider
      avatar
      now
      delta
      series {
        day
        count
      }
    }
    top {
      targetId
      postId
      provider
      account
      title
      engagement
      views
      url
      at {
        timestamp
      }
    }
    upcoming {
      ...FlxSocialPostRow
    }
    errors {
      targetId
      postId
      account
      provider
      error
      at {
        timestamp
      }
    }
  }
}

fragment FlxSocialCapsFields on FlxSocialCaps {
  text
  image
  video
  gif
  maxText
  maxImages
  maxVideos
  mix
  needsMedia
  edit
  delete
  comment
  metrics
  options
}

fragment FlxSocialMediaRow on FlxSocialMedia {
  databaseId
  url
  kind
  mime
  bytes
  width
  height
  duration
  thumb
  name
  alt
}

fragment FlxSocialOptionsFields on FlxSocialOptions {
  title
  link
  board
  privacy
  igType
  flxCategory
  playlist
  tiktokPrivacy
  gbpTopic
  gbpCta
  gbpCtaUrl
  waKind
  waTo
  firstComment
  liVisibility
  alt
  thumbUrl
  replySettings
  eventTitle
  eventStart
  eventEnd
  offerCode
  madeForKids
  notify
  shorts
  disableComment
  disableDuet
  disableStitch
  aiGenerated
  brandContent
  brandOrganic
  shareToFeed
  autoMusic
  tags
}

fragment FlxSocialPostRow on FlxSocialPost {
  id
  databaseId
  status
  title
  content
  tags
  repeatDays
  source
  note
  author
  authorId
  approvedBy
  approver
  media {
    ...FlxSocialMediaRow
  }
  scheduledAt {
    timestamp
    label
  }
  publishedAt {
    timestamp
    label
  }
  created {
    timestamp
  }
  updated {
    timestamp
  }
  targets {
    ...FlxSocialTargetRow
  }
}

fragment FlxSocialTargetRow on FlxSocialTarget {
  id
  databaseId
  accountId
  provider
  account
  avatar
  status
  remoteUrl
  error
  publishedAt {
    timestamp
    label
  }
  metrics {
    views
    impressions
    reach
    clicks
    likes
    comments
    shares
    saves
  }
  caps {
    ...FlxSocialCapsFields
  }
  content
  media {
    ...FlxSocialMediaRow
  }
  options {
    ...FlxSocialOptionsFields
  }
}`},xd={id:`cec3bd8f7f67ca6ade378ae4c96239c14fb729e6acb36deaae2f619716abbff3`,name:`FlxSocialStatsRefresh`,kind:`mutation`,plugin:`flx-social`,document:`mutation FlxSocialStatsRefresh($input: FlxSocialStatsRefreshInput!) {
  flxSocialStatsRefresh(input: $input) {
    updated
    errors {
      code
      message
      field
    }
  }
}`},Sd={id:`66b1e332cd2d0ad55c6d27fe7d60d1b50aadd3cbaa44a561e8029892cd063639`,name:`FlxSocialStudioMedia`,kind:`query`,plugin:`flx-social`,document:`query FlxSocialStudioMedia {
  flxSocialStudioMedia {
    databaseId
    kind
    url
    thumb
    title
    prompt
    attachmentId
    width
    height
  }
}`},Cd={id:`7da6e2bb835c2e70fa8a23e8b0dc537b13ef3f65a0d2c2166929c0035bfa67e1`,name:`FlxSocialTargetRemoteDelete`,kind:`mutation`,plugin:`flx-social`,document:`mutation FlxSocialTargetRemoteDelete($input: FlxSocialTargetRemoteDeleteInput!) {
  flxSocialTargetRemoteDelete(input: $input) {
    post {
      ...FlxSocialPostRow
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxSocialCapsFields on FlxSocialCaps {
  text
  image
  video
  gif
  maxText
  maxImages
  maxVideos
  mix
  needsMedia
  edit
  delete
  comment
  metrics
  options
}

fragment FlxSocialMediaRow on FlxSocialMedia {
  databaseId
  url
  kind
  mime
  bytes
  width
  height
  duration
  thumb
  name
  alt
}

fragment FlxSocialOptionsFields on FlxSocialOptions {
  title
  link
  board
  privacy
  igType
  flxCategory
  playlist
  tiktokPrivacy
  gbpTopic
  gbpCta
  gbpCtaUrl
  waKind
  waTo
  firstComment
  liVisibility
  alt
  thumbUrl
  replySettings
  eventTitle
  eventStart
  eventEnd
  offerCode
  madeForKids
  notify
  shorts
  disableComment
  disableDuet
  disableStitch
  aiGenerated
  brandContent
  brandOrganic
  shareToFeed
  autoMusic
  tags
}

fragment FlxSocialPostRow on FlxSocialPost {
  id
  databaseId
  status
  title
  content
  tags
  repeatDays
  source
  note
  author
  authorId
  approvedBy
  approver
  media {
    ...FlxSocialMediaRow
  }
  scheduledAt {
    timestamp
    label
  }
  publishedAt {
    timestamp
    label
  }
  created {
    timestamp
  }
  updated {
    timestamp
  }
  targets {
    ...FlxSocialTargetRow
  }
}

fragment FlxSocialTargetRow on FlxSocialTarget {
  id
  databaseId
  accountId
  provider
  account
  avatar
  status
  remoteUrl
  error
  publishedAt {
    timestamp
    label
  }
  metrics {
    views
    impressions
    reach
    clicks
    likes
    comments
    shares
    saves
  }
  caps {
    ...FlxSocialCapsFields
  }
  content
  media {
    ...FlxSocialMediaRow
  }
  options {
    ...FlxSocialOptionsFields
  }
}`},wd={id:`f29b2c9dd5cf3050b293f38e5629814b12276ac912c24267681f5bdce78172e2`,name:`FlxSocialTargetRemoteEdit`,kind:`mutation`,plugin:`flx-social`,document:`mutation FlxSocialTargetRemoteEdit($input: FlxSocialTargetRemoteEditInput!) {
  flxSocialTargetRemoteEdit(input: $input) {
    post {
      ...FlxSocialPostRow
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxSocialCapsFields on FlxSocialCaps {
  text
  image
  video
  gif
  maxText
  maxImages
  maxVideos
  mix
  needsMedia
  edit
  delete
  comment
  metrics
  options
}

fragment FlxSocialMediaRow on FlxSocialMedia {
  databaseId
  url
  kind
  mime
  bytes
  width
  height
  duration
  thumb
  name
  alt
}

fragment FlxSocialOptionsFields on FlxSocialOptions {
  title
  link
  board
  privacy
  igType
  flxCategory
  playlist
  tiktokPrivacy
  gbpTopic
  gbpCta
  gbpCtaUrl
  waKind
  waTo
  firstComment
  liVisibility
  alt
  thumbUrl
  replySettings
  eventTitle
  eventStart
  eventEnd
  offerCode
  madeForKids
  notify
  shorts
  disableComment
  disableDuet
  disableStitch
  aiGenerated
  brandContent
  brandOrganic
  shareToFeed
  autoMusic
  tags
}

fragment FlxSocialPostRow on FlxSocialPost {
  id
  databaseId
  status
  title
  content
  tags
  repeatDays
  source
  note
  author
  authorId
  approvedBy
  approver
  media {
    ...FlxSocialMediaRow
  }
  scheduledAt {
    timestamp
    label
  }
  publishedAt {
    timestamp
    label
  }
  created {
    timestamp
  }
  updated {
    timestamp
  }
  targets {
    ...FlxSocialTargetRow
  }
}

fragment FlxSocialTargetRow on FlxSocialTarget {
  id
  databaseId
  accountId
  provider
  account
  avatar
  status
  remoteUrl
  error
  publishedAt {
    timestamp
    label
  }
  metrics {
    views
    impressions
    reach
    clicks
    likes
    comments
    shares
    saves
  }
  caps {
    ...FlxSocialCapsFields
  }
  content
  media {
    ...FlxSocialMediaRow
  }
  options {
    ...FlxSocialOptionsFields
  }
}`},Td={id:`88757680a741928fd61401bf95f40bb3b72e4fb500b7beb55403c4a4ddb692e4`,name:`FlxSocialTargetRetry`,kind:`mutation`,plugin:`flx-social`,document:`mutation FlxSocialTargetRetry($input: FlxSocialTargetRetryInput!) {
  flxSocialTargetRetry(input: $input) {
    post {
      ...FlxSocialPostRow
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxSocialCapsFields on FlxSocialCaps {
  text
  image
  video
  gif
  maxText
  maxImages
  maxVideos
  mix
  needsMedia
  edit
  delete
  comment
  metrics
  options
}

fragment FlxSocialMediaRow on FlxSocialMedia {
  databaseId
  url
  kind
  mime
  bytes
  width
  height
  duration
  thumb
  name
  alt
}

fragment FlxSocialOptionsFields on FlxSocialOptions {
  title
  link
  board
  privacy
  igType
  flxCategory
  playlist
  tiktokPrivacy
  gbpTopic
  gbpCta
  gbpCtaUrl
  waKind
  waTo
  firstComment
  liVisibility
  alt
  thumbUrl
  replySettings
  eventTitle
  eventStart
  eventEnd
  offerCode
  madeForKids
  notify
  shorts
  disableComment
  disableDuet
  disableStitch
  aiGenerated
  brandContent
  brandOrganic
  shareToFeed
  autoMusic
  tags
}

fragment FlxSocialPostRow on FlxSocialPost {
  id
  databaseId
  status
  title
  content
  tags
  repeatDays
  source
  note
  author
  authorId
  approvedBy
  approver
  media {
    ...FlxSocialMediaRow
  }
  scheduledAt {
    timestamp
    label
  }
  publishedAt {
    timestamp
    label
  }
  created {
    timestamp
  }
  updated {
    timestamp
  }
  targets {
    ...FlxSocialTargetRow
  }
}

fragment FlxSocialTargetRow on FlxSocialTarget {
  id
  databaseId
  accountId
  provider
  account
  avatar
  status
  remoteUrl
  error
  publishedAt {
    timestamp
    label
  }
  metrics {
    views
    impressions
    reach
    clicks
    likes
    comments
    shares
    saves
  }
  caps {
    ...FlxSocialCapsFields
  }
  content
  media {
    ...FlxSocialMediaRow
  }
  options {
    ...FlxSocialOptionsFields
  }
}`},Ed={id:`f8d604a8bbf847a49e9b83a886cc1f5c1f6bc02be42716dd0ad361dacdfdd65f`,name:`FlxSocialTickKeyReveal`,kind:`mutation`,plugin:`flx-social`,document:`mutation FlxSocialTickKeyReveal($input: FlxSocialTickKeyRevealInput!) {
  flxSocialTickKeyReveal(input: $input) {
    url
    errors {
      code
      message
      field
    }
  }
}`},Dd={id:`df8b65ba6af7222044b383bcd58eb659a7dbcfc1aef6943b475750d6f51562a2`,name:`FlxSocialTickRun`,kind:`mutation`,plugin:`flx-social`,document:`mutation FlxSocialTickRun($input: FlxSocialTickRunInput!) {
  flxSocialTickRun(input: $input) {
    processed
    due
    errors {
      code
      message
      field
    }
  }
}`},Od={id:`1431f1fc9a3b21f5302c2d3cb267ddc62497d15d14a8c8ea57ce7cb8070d5cd3`,name:`FlxSocialWhatsAppAdd`,kind:`mutation`,plugin:`flx-social`,document:`mutation FlxSocialWhatsAppAdd($input: FlxSocialWhatsAppAddInput!) {
  flxSocialWhatsAppAdd(input: $input) {
    added
    accounts {
      ...FlxSocialAccountRow
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxSocialAccountRow on FlxSocialAccount {
  id
  databaseId
  provider
  via
  network
  name
  username
  avatar
  status
  expires {
    timestamp
  }
  kind
  premium
  lastError
  boards {
    id
    name
  }
  groups {
    id
    name
  }
  playlists {
    id
    name
  }
  caps {
    ...FlxSocialCapsFields
  }
}

fragment FlxSocialCapsFields on FlxSocialCaps {
  text
  image
  video
  gif
  maxText
  maxImages
  maxVideos
  mix
  needsMedia
  edit
  delete
  comment
  metrics
  options
}`},kd={id:`770bd0bc66b661e8dbf40c7acceacf1953312994effd37432fcfc1edf5ed5bf4`,name:`FlxSocialWhatsAppTargets`,kind:`query`,plugin:`flx-social`,document:`query FlxSocialWhatsAppTargets {
  flxSocialWhatsAppTargets {
    extId
    name
    kind
    avatar
    exists
  }
}`},Ad={id:`c0c034497a50d8f207d50ee8d53dee71fb810f0dfd57c6163345be91a32f0a5b`,name:`FlxSpeedAutoload`,kind:`query`,plugin:`flx-speed`,document:`query FlxSpeedAutoload {
  flxSpeedAutoload {
    count
    totalKb
    tone
    largest {
      name
      owner
      kb
    }
  }
}`},jd={id:`8d270a918a41d495c99f9871ce13a133eade0ce31328d7c2bd4123e82cb5e2c6`,name:`FlxSpeedCache`,kind:`query`,plugin:`flx-speed`,document:`query FlxSpeedCache {
  flxSpeedCache {
    ...FlxSpeedCacheFields
  }
}

fragment FlxSpeedCacheFields on FlxSpeedCache {
  pendingError
  litespeedServer
  extensions {
    memcached
    redis
    sqlite3
    igbinary
  }
  litespeed {
    name
    installed
    active
    version
    pageCache
    object
    objectKind
    objectHost
  }
  sqlite {
    name
    installed
    active
    version
    fileName
    fileSize
  }
  dropinExists
  dropinOwner
  dropinName
  provider
  persistent
  conflicts {
    code
    text
    repairable
  }
  test {
    at {
      ...FlxSpeedWhenFields
    }
    provider
    persistent
    ms
    error
  }
  settingsUrls {
    litespeedPage
    litespeedObject
    sqlitePlugin
  }
  canInstall
}

fragment FlxSpeedWhenFields on FlxSpeedWhen {
  timestamp
  short
  date
  relative
}`},Md={id:`d977b224915686fef097ececbb92793cf30eced524668174faa48191478ee08f`,name:`FlxSpeedCacheRun`,kind:`mutation`,plugin:`flx-speed`,document:`mutation FlxSpeedCacheRun($input: FlxSpeedCacheRunInput!) {
  flxSpeedCacheRun(input: $input) {
    message
    cache {
      ...FlxSpeedCacheFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxSpeedCacheFields on FlxSpeedCache {
  pendingError
  litespeedServer
  extensions {
    memcached
    redis
    sqlite3
    igbinary
  }
  litespeed {
    name
    installed
    active
    version
    pageCache
    object
    objectKind
    objectHost
  }
  sqlite {
    name
    installed
    active
    version
    fileName
    fileSize
  }
  dropinExists
  dropinOwner
  dropinName
  provider
  persistent
  conflicts {
    code
    text
    repairable
  }
  test {
    at {
      ...FlxSpeedWhenFields
    }
    provider
    persistent
    ms
    error
  }
  settingsUrls {
    litespeedPage
    litespeedObject
    sqlitePlugin
  }
  canInstall
}

fragment FlxSpeedWhenFields on FlxSpeedWhen {
  timestamp
  short
  date
  relative
}`},Nd={id:`fcd076afcbd146a9e6ca574ba597984e1637eee1b8f35aa9b512e428916aaa43`,name:`FlxSpeedCleanup`,kind:`mutation`,plugin:`flx-speed`,document:`mutation FlxSpeedCleanup($input: FlxSpeedCleanupInput!) {
  flxSpeedCleanup(input: $input) {
    done
    errors {
      code
      message
      field
    }
  }
}`},Pd={id:`48d2ae9c4348a0b4300b2fc4b0254b07472858e0e5f65eaddd4996ce4801bb4d`,name:`FlxSpeedConfig`,kind:`query`,plugin:`flx-speed`,document:`query FlxSpeedConfig {
  flxSpeedConfig {
    canManage
    recording
    classicUrl
    adminUrl
    tabs {
      key
      label
      adminOnly
    }
    flags {
      key
      label
    }
    types {
      key
      label
    }
  }
}`},Fd={id:`58ed686173cd507ef595683e7cbf4b30ed514b82612dd1caa4e75a2199f885f0`,name:`FlxSpeedCron`,kind:`query`,plugin:`flx-speed`,document:`query FlxSpeedCron {
  flxSpeedCron {
    disabled
    events
    overdue
    lastSeen {
      ...FlxSpeedWhenFields
    }
    lastWarn
    timings {
      hook
      component
      runs
      avgMs
      maxMs
      lastMs
      lastAt {
        ...FlxSpeedWhenFields
      }
      cut
      slow
    }
    items {
      hook
      next {
        ...FlxSpeedWhenFields
      }
      schedule
      args
      overdue
    }
  }
}

fragment FlxSpeedWhenFields on FlxSpeedWhen {
  timestamp
  short
  date
  relative
}`},Id={id:`8de800753b00b5e90b240028948dd2ee2a99c1c6e89ef22b03eae970f15f2a3f`,name:`FlxSpeedDatabase`,kind:`query`,plugin:`flx-speed`,document:`query FlxSpeedDatabase {
  flxSpeedDatabase {
    cards {
      label
      value
      tone
    }
    sections {
      ...FlxSpeedSectionFields
    }
    jobs {
      key
      label
      count
      runnable
    }
    info {
      label
      count
    }
    tables {
      name
      engine
      rows
      data
      index
      free
      collate
    }
  }
}

fragment FlxSpeedSectionFields on FlxSpeedSection {
  key
  title
  rows {
    label
    value
  }
}`},Ld={id:`7d247ff1bb9def8192c868f601c45a17feed2dfb10ea254afa0b785be069a8c8`,name:`FlxSpeedLive`,kind:`query`,plugin:`flx-speed`,document:`query FlxSpeedLive {
  flxSpeedLive {
    meters {
      key
      label
      text
      sub
      pct
    }
    note
  }
}`},Rd={id:`f053efbf67cf7f284fd5c1efd1a0157d89c3beedf57981dde2a693e1b6567f7f`,name:`FlxSpeedPageSpeed`,kind:`query`,plugin:`flx-speed`,document:`query FlxSpeedPageSpeed {
  flxSpeedPageSpeed {
    ...FlxSpeedPageSpeedFields
  }
}

fragment FlxSpeedPageSpeedFields on FlxSpeedPageSpeed {
  toggles {
    key
    on
    forced
  }
  cssScope
  inlineKb
  safelist
  exclude
  skipUrls
  cssFiles
  jsFiles
  cacheBytes
  homeUrl
  offUrl
  auditUrl
  animations {
    name
    props
    file
    reduced
  }
  seenFiles
  seenAt {
    ...FlxSpeedWhenFields
  }
}

fragment FlxSpeedWhenFields on FlxSpeedWhen {
  timestamp
  short
  date
  relative
}`},zd={id:`b375ed8680d809378b5e9616f1f1bc440c2e912041b84d39d6df690eb4de4c09`,name:`FlxSpeedPageSpeedClear`,kind:`mutation`,plugin:`flx-speed`,document:`mutation FlxSpeedPageSpeedClear {
  flxSpeedPageSpeedClear(input: {  }) {
    pageSpeed {
      ...FlxSpeedPageSpeedFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxSpeedPageSpeedFields on FlxSpeedPageSpeed {
  toggles {
    key
    on
    forced
  }
  cssScope
  inlineKb
  safelist
  exclude
  skipUrls
  cssFiles
  jsFiles
  cacheBytes
  homeUrl
  offUrl
  auditUrl
  animations {
    name
    props
    file
    reduced
  }
  seenFiles
  seenAt {
    ...FlxSpeedWhenFields
  }
}

fragment FlxSpeedWhenFields on FlxSpeedWhen {
  timestamp
  short
  date
  relative
}`},Bd={id:`e4e117cb961c1485e8fd5b4c322f34231ddec9056751ec79317e99985fca16bc`,name:`FlxSpeedPageSpeedSave`,kind:`mutation`,plugin:`flx-speed`,document:`mutation FlxSpeedPageSpeedSave($input: FlxSpeedPageSpeedSaveInput!) {
  flxSpeedPageSpeedSave(input: $input) {
    pageSpeed {
      ...FlxSpeedPageSpeedFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxSpeedPageSpeedFields on FlxSpeedPageSpeed {
  toggles {
    key
    on
    forced
  }
  cssScope
  inlineKb
  safelist
  exclude
  skipUrls
  cssFiles
  jsFiles
  cacheBytes
  homeUrl
  offUrl
  auditUrl
  animations {
    name
    props
    file
    reduced
  }
  seenFiles
  seenAt {
    ...FlxSpeedWhenFields
  }
}

fragment FlxSpeedWhenFields on FlxSpeedWhen {
  timestamp
  short
  date
  relative
}`},Vd={id:`7dbefa1a379a4febe1f2eb7c39c6f399f2bfa417df3cd57c8cf0ede758a3b3c7`,name:`FlxSpeedProfile`,kind:`mutation`,plugin:`flx-speed`,document:`mutation FlxSpeedProfile($input: FlxSpeedProfileInput!) {
  flxSpeedProfile(input: $input) {
    recordId
    status
    url
    errors {
      code
      message
      field
    }
  }
}`},Hd={id:`d43528eacd33ad43a20ded425950c72cfe41d37466f94418bbb5a91d9bd39bd1`,name:`FlxSpeedRecord`,kind:`query`,plugin:`flx-speed`,document:`query FlxSpeedRecord($id: Int!) {
  flxSpeedRecord(id: $id) {
    record {
      ...FlxSpeedRecordRow
    }
    data
    labels
    panel {
      slowQueryMs
      slowMs
      strings
      scriptUrl
      styleUrl
    }
  }
}

fragment FlxSpeedRecordRow on FlxSpeedRecord {
  databaseId
  at {
    ...FlxSpeedWhenFields
  }
  url
  method
  type
  typeLabel
  status
  ms
  memKb
  queries
  queryMs
  http
  errors
  flags {
    key
    label
  }
  failed
}

fragment FlxSpeedWhenFields on FlxSpeedWhen {
  timestamp
  short
  date
  relative
}`},Ud={id:`b6692580ef2fbfa27c06265ef8f344b27cc749cd14f6cfb2725953194ca7909a`,name:`FlxSpeedRecords`,kind:`query`,plugin:`flx-speed`,document:`query FlxSpeedRecords($first: Int = 25, $after: String, $hours: Int, $flag: String, $type: String, $q: String, $slow: Boolean) {
  flxSpeedRecords(
    first: $first
    after: $after
    hours: $hours
    flag: $flag
    type: $type
    q: $q
    slow: $slow
  ) {
    nodes {
      ...FlxSpeedRecordRow
    }
    pageInfo {
      hasNextPage
      endCursor
    }
    totalCount
  }
}

fragment FlxSpeedRecordRow on FlxSpeedRecord {
  databaseId
  at {
    ...FlxSpeedWhenFields
  }
  url
  method
  type
  typeLabel
  status
  ms
  memKb
  queries
  queryMs
  http
  errors
  flags {
    key
    label
  }
  failed
}

fragment FlxSpeedWhenFields on FlxSpeedWhen {
  timestamp
  short
  date
  relative
}`},Wd={id:`845b54851a74fba07a12deeefeb2c7b71f6ecfaaa759daa50c6041a482dddb25`,name:`FlxSpeedRecordsClear`,kind:`mutation`,plugin:`flx-speed`,document:`mutation FlxSpeedRecordsClear {
  flxSpeedRecordsClear(input: {  }) {
    cleared
    errors {
      code
      message
      field
    }
  }
}`},Gd={id:`9234ad49b162d1b924b722bc341baff844c5c5fe32121c5f3c604fc0d018b89a`,name:`FlxSpeedServer`,kind:`query`,plugin:`flx-speed`,document:`query FlxSpeedServer {
  flxSpeedServer {
    ...FlxSpeedSectionFields
  }
}

fragment FlxSpeedSectionFields on FlxSpeedSection {
  key
  title
  rows {
    label
    value
  }
}`},Kd={id:`3ed06bef7eb6f4c9e11545d09afef2ce9ff9cbc1fd38115124ff2b649e3d630f`,name:`FlxSpeedSettings`,kind:`query`,plugin:`flx-speed`,document:`query FlxSpeedSettings {
  flxSpeedSettings {
    ...FlxSpeedSettingsFields
  }
}

fragment FlxSpeedSettingsFields on FlxSpeedSettings {
  panel
  panelFront
  caps
  record
  recordAdmins
  sample
  slowMs
  slowQueryMs
  keepDays
  maxRows
  diskQuotaGb
  loginSlug
  loginBlocked
  loginSlugLocked
  loginDisabled
  loginActive
  loginUrl
  loginPrefix
  loginMovedUrl
  mcpActive
  mcpTools
}`},qd={id:`ae1ea2b03f50ac55abebc5ae0a507d77e463e14edae360feaf1646ebd2ddaac4`,name:`FlxSpeedSettingsSave`,kind:`mutation`,plugin:`flx-speed`,document:`mutation FlxSpeedSettingsSave($input: FlxSpeedSettingsSaveInput!) {
  flxSpeedSettingsSave(input: $input) {
    settings {
      ...FlxSpeedSettingsFields
    }
    loginChanged
    loginRemoved
    errors {
      code
      message
      field
    }
  }
}

fragment FlxSpeedSettingsFields on FlxSpeedSettings {
  panel
  panelFront
  caps
  record
  recordAdmins
  sample
  slowMs
  slowQueryMs
  keepDays
  maxRows
  diskQuotaGb
  loginSlug
  loginBlocked
  loginSlugLocked
  loginDisabled
  loginActive
  loginUrl
  loginPrefix
  loginMovedUrl
  mcpActive
  mcpTools
}`},Jd={id:`29e3951ab3ac534d8bc6a7abc8e6aaa037842a052d95472eddaa6c714ad66e7e`,name:`FlxSpeedSummary`,kind:`query`,plugin:`flx-speed`,document:`query FlxSpeedSummary($hours: Int = 24) {
  flxSpeedHints {
    status
    label
    message
    actionUrl
    actionLabel
  }
  flxSpeedSummary(hours: $hours) {
    hours
    recorded
    msAvg
    msP95
    msMax
    flags {
      key
      label
      count
      tone
    }
    byType {
      type
      label
      count
      msAvg
      msP50
      msP95
      msMax
    }
    slowestUrls {
      url
      count
      msAvg
      msMax
      errors
    }
    components {
      component
      requests
      queries
      msPerRequest
    }
    slowQueries {
      sql
      error
      component
      count
      msAvg
      msMax
      lastId
    }
    phpErrors {
      level
      message
      file
      component
      requests
      lastId
    }
    httpCalls {
      endpoint
      component
      count
      failed
      msAvg
      lastError
    }
  }
}`},Yd={id:`a6ad626fabff2f9904a2f88aec77a49b4dfd900c575ea7fd357b0234aca73d82`,name:`FlxSpeedSystem`,kind:`query`,plugin:`flx-speed`,document:`query FlxSpeedSystem {
  flxSpeedSystem {
    checks {
      id
      source
      group
      groupLabel
      label
      status
      message
      actionUrl
      actionLabel
    }
    summary {
      ok
      warning
      error
      info
    }
    fixes {
      at {
        ...FlxSpeedWhenFields
      }
      user
      label
      value
      before
      after
      ok
      message
    }
    hasFixes
  }
}

fragment FlxSpeedWhenFields on FlxSpeedWhen {
  timestamp
  short
  date
  relative
}`},Xd={id:`7e536f64c2f2071ee080da4c303e3ff3df331d4ee5454e2d32e6ca2cfa558491`,name:`FlxStudioBrainstorm`,kind:`mutation`,plugin:`flx-studio`,document:`mutation FlxStudioBrainstorm($input: FlxStudioBrainstormInput!) {
  flxStudioBrainstorm(input: $input) {
    batch
    ideas {
      title
      prompt
    }
    errors {
      code
      message
      field
    }
  }
}`},Zd={id:`164e3eaaab653626f4560a3b3c33be0334bea85986ca1777daa2d7b6bd689aab`,name:`FlxStudioCancel`,kind:`mutation`,plugin:`flx-studio`,document:`mutation FlxStudioCancel($input: FlxStudioCancelInput!) {
  flxStudioCancel(input: $input) {
    items {
      ...FlxStudioItemRow
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxStudioItemRow on FlxStudioItem {
  id
  databaseId
  kind
  state
  job
  batch
  parentId
  folderId
  title
  prompt
  model
  provider
  params {
    aspect
    resolution
    quality
    count
    duration
    audio
    progress
    draft
    edit
    enhanced
    idea
    protected
    refs {
      type
      id
      role
      name
      thumb
      photos
    }
  }
  url
  thumb
  mime
  width
  height
  bytes
  cost
  error
  favorite
  attachmentId
  ownerId
  ownerName
  createdAt {
    timestamp
  }
  updatedAt {
    timestamp
  }
}`},Qd={id:`412a1cf0eb420e33030acdc395810cb1317af6d7530bddff047baab4845ff908`,name:`FlxStudioEnhance`,kind:`mutation`,plugin:`flx-studio`,document:`mutation FlxStudioEnhance($input: FlxStudioEnhanceInput!) {
  flxStudioEnhance(input: $input) {
    prompt
    errors {
      code
      message
      field
    }
  }
}`},$d={id:`93c9aa7f8a19fc0358f9c0f5fce98107b3cb6406d5c75a3e23d35bafc2030270`,name:`FlxStudioFolderCreate`,kind:`mutation`,plugin:`flx-studio`,document:`mutation FlxStudioFolderCreate($input: FlxStudioFolderCreateInput!) {
  flxStudioFolderCreate(input: $input) {
    folder {
      ...FlxStudioFolderRow
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxStudioFolderRow on FlxStudioFolder {
  databaseId
  parentId
  name
  shared
  ownerId
}`},ef={id:`9ecd95b4c0e16c01a049c04b82f79013ad067a1dd99cd5a8186be641a6f36288`,name:`FlxStudioFolderDelete`,kind:`mutation`,plugin:`flx-studio`,document:`mutation FlxStudioFolderDelete($input: FlxStudioFolderDeleteInput!) {
  flxStudioFolderDelete(input: $input) {
    deletedId
    errors {
      code
      message
      field
    }
  }
}`},tf={id:`ac9f3ba4ecb20b0da721b057651d3f6d4670fade63fa567ffff21a55bbfa1e4f`,name:`FlxStudioFolderUpdate`,kind:`mutation`,plugin:`flx-studio`,document:`mutation FlxStudioFolderUpdate($input: FlxStudioFolderUpdateInput!) {
  flxStudioFolderUpdate(input: $input) {
    folder {
      ...FlxStudioFolderRow
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxStudioFolderRow on FlxStudioFolder {
  databaseId
  parentId
  name
  shared
  ownerId
}`},nf={id:`9bc13e2c994ded586d4eee73ff381a8d1e21c82a079689d5e02053485353496a`,name:`FlxStudioGenerate`,kind:`mutation`,plugin:`flx-studio`,document:`mutation FlxStudioGenerate($input: FlxStudioGenerateInput!) {
  flxStudioGenerate(input: $input) {
    items {
      ...FlxStudioItemRow
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxStudioItemRow on FlxStudioItem {
  id
  databaseId
  kind
  state
  job
  batch
  parentId
  folderId
  title
  prompt
  model
  provider
  params {
    aspect
    resolution
    quality
    count
    duration
    audio
    progress
    draft
    edit
    enhanced
    idea
    protected
    refs {
      type
      id
      role
      name
      thumb
      photos
    }
  }
  url
  thumb
  mime
  width
  height
  bytes
  cost
  error
  favorite
  attachmentId
  ownerId
  ownerName
  createdAt {
    timestamp
  }
  updatedAt {
    timestamp
  }
}`},rf={id:`639f7d0675693c31cb95b48aabe5b674671e4f6df5db262ee98e9354c4f2941f`,name:`FlxStudioItems`,kind:`query`,plugin:`flx-studio`,document:`query FlxStudioItems($first: Int = 60, $after: String, $folderId: Int, $kind: FlxStudioKind, $favorite: Boolean, $batch: String, $search: String, $allOwners: Boolean) {
  flxStudioItems(
    first: $first
    after: $after
    folderId: $folderId
    kind: $kind
    favorite: $favorite
    batch: $batch
    search: $search
    allOwners: $allOwners
  ) {
    ...FlxStudioItemPage
  }
}

fragment FlxStudioItemPage on FlxStudioItemConnection {
  nodes {
    ...FlxStudioItemRow
  }
  pageInfo {
    hasNextPage
    endCursor
  }
}

fragment FlxStudioItemRow on FlxStudioItem {
  id
  databaseId
  kind
  state
  job
  batch
  parentId
  folderId
  title
  prompt
  model
  provider
  params {
    aspect
    resolution
    quality
    count
    duration
    audio
    progress
    draft
    edit
    enhanced
    idea
    protected
    refs {
      type
      id
      role
      name
      thumb
      photos
    }
  }
  url
  thumb
  mime
  width
  height
  bytes
  cost
  error
  favorite
  attachmentId
  ownerId
  ownerName
  createdAt {
    timestamp
  }
  updatedAt {
    timestamp
  }
}`},af={id:`5c12139fff325a5d541ffe31a43bbdab23d6b3e372fff9323d164547a5d0c353`,name:`FlxStudioItemsDelete`,kind:`mutation`,plugin:`flx-studio`,document:`mutation FlxStudioItemsDelete($input: FlxStudioItemsDeleteInput!) {
  flxStudioItemsDelete(input: $input) {
    deletedIds
    errors {
      code
      message
      field
    }
  }
}`},of={id:`ed4c508fa39d29a80a706703e8aecf3b0830064acc79dc3824204f955ee94ae1`,name:`FlxStudioItemsMove`,kind:`mutation`,plugin:`flx-studio`,document:`mutation FlxStudioItemsMove($input: FlxStudioItemsMoveInput!) {
  flxStudioItemsMove(input: $input) {
    movedIds
    errors {
      code
      message
      field
    }
  }
}`},sf={id:`b6814f6729f348c9e0b952a2b4487db6976a118af605e0a4a6f300163c33332e`,name:`FlxStudioItemToLibrary`,kind:`mutation`,plugin:`flx-studio`,document:`mutation FlxStudioItemToLibrary($input: FlxStudioItemToLibraryInput!) {
  flxStudioItemToLibrary(input: $input) {
    library {
      attachmentId
      editUrl
      url
    }
    errors {
      code
      message
      field
    }
  }
}`},cf={id:`82ed1fcbf3ca9509636cc0cc2917dc945f9c446c42ee0461571e8e6826727144`,name:`FlxStudioItemUpdate`,kind:`mutation`,plugin:`flx-studio`,document:`mutation FlxStudioItemUpdate($input: FlxStudioItemUpdateInput!) {
  flxStudioItemUpdate(input: $input) {
    item {
      ...FlxStudioItemRow
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxStudioItemRow on FlxStudioItem {
  id
  databaseId
  kind
  state
  job
  batch
  parentId
  folderId
  title
  prompt
  model
  provider
  params {
    aspect
    resolution
    quality
    count
    duration
    audio
    progress
    draft
    edit
    enhanced
    idea
    protected
    refs {
      type
      id
      role
      name
      thumb
      photos
    }
  }
  url
  thumb
  mime
  width
  height
  bytes
  cost
  error
  favorite
  attachmentId
  ownerId
  ownerName
  createdAt {
    timestamp
  }
  updatedAt {
    timestamp
  }
}`},lf={id:`df8d9048b9a909150a5b758644ccfaae13f920a46ff85df0a5de0a5edef196d5`,name:`FlxStudioPersonCreate`,kind:`mutation`,plugin:`flx-studio`,document:`mutation FlxStudioPersonCreate($input: FlxStudioPersonCreateInput!) {
  flxStudioPersonCreate(input: $input) {
    person {
      ...FlxStudioPersonRow
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxStudioPersonRow on FlxStudioPerson {
  databaseId
  name
  ownerId
  photos {
    ...FlxStudioRefRow
  }
}

fragment FlxStudioRefRow on FlxStudioRef {
  databaseId
  personId
  name
  role
  url
  thumb
  mime
  width
  height
  saved
}`},uf={id:`715fd6d84c8d95994b9cf336dfa63288931d4f28adc31c3b5e0074cba19aa55c`,name:`FlxStudioPersonDelete`,kind:`mutation`,plugin:`flx-studio`,document:`mutation FlxStudioPersonDelete($input: FlxStudioPersonDeleteInput!) {
  flxStudioPersonDelete(input: $input) {
    deletedId
    errors {
      code
      message
      field
    }
  }
}`},df={id:`b929a0c4365da430782991c15105207e5722bfaa9c23583e7535c6a823c9b8a8`,name:`FlxStudioPersonRename`,kind:`mutation`,plugin:`flx-studio`,document:`mutation FlxStudioPersonRename($input: FlxStudioPersonRenameInput!) {
  flxStudioPersonRename(input: $input) {
    person {
      ...FlxStudioPersonRow
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxStudioPersonRow on FlxStudioPerson {
  databaseId
  name
  ownerId
  photos {
    ...FlxStudioRefRow
  }
}

fragment FlxStudioRefRow on FlxStudioRef {
  databaseId
  personId
  name
  role
  url
  thumb
  mime
  width
  height
  saved
}`},ff={id:`8592ab98d0e723bac97426d1c9853126e94192f67de8787c77cf8a65a5707321`,name:`FlxStudioPoll`,kind:`mutation`,plugin:`flx-studio`,document:`mutation FlxStudioPoll($input: FlxStudioPollInput!) {
  flxStudioPoll(input: $input) {
    items {
      ...FlxStudioItemRow
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxStudioItemRow on FlxStudioItem {
  id
  databaseId
  kind
  state
  job
  batch
  parentId
  folderId
  title
  prompt
  model
  provider
  params {
    aspect
    resolution
    quality
    count
    duration
    audio
    progress
    draft
    edit
    enhanced
    idea
    protected
    refs {
      type
      id
      role
      name
      thumb
      photos
    }
  }
  url
  thumb
  mime
  width
  height
  bytes
  cost
  error
  favorite
  attachmentId
  ownerId
  ownerName
  createdAt {
    timestamp
  }
  updatedAt {
    timestamp
  }
}`},pf={id:`076f0f83b765ad61ba0d1034777af88df4d15742683110a1390fc3320e815248`,name:`FlxStudioRefCreate`,kind:`mutation`,plugin:`flx-studio`,document:`mutation FlxStudioRefCreate($input: FlxStudioRefCreateInput!) {
  flxStudioRefCreate(input: $input) {
    ref {
      ...FlxStudioRefRow
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxStudioRefRow on FlxStudioRef {
  databaseId
  personId
  name
  role
  url
  thumb
  mime
  width
  height
  saved
}`},mf={id:`4cc7a8b993dd67b840279ee0ecdb4ad0059d3de9fb975053551e0907c9b35778`,name:`FlxStudioRefDelete`,kind:`mutation`,plugin:`flx-studio`,document:`mutation FlxStudioRefDelete($input: FlxStudioRefDeleteInput!) {
  flxStudioRefDelete(input: $input) {
    deletedId
    errors {
      code
      message
      field
    }
  }
}`},hf={id:`7bcbc27e22f195e5ce14ab38eedd554807ce1e4f5d27c4bd6837a7f823fed355`,name:`FlxStudioRefUpdate`,kind:`mutation`,plugin:`flx-studio`,document:`mutation FlxStudioRefUpdate($input: FlxStudioRefUpdateInput!) {
  flxStudioRefUpdate(input: $input) {
    ref {
      ...FlxStudioRefRow
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxStudioRefRow on FlxStudioRef {
  databaseId
  personId
  name
  role
  url
  thumb
  mime
  width
  height
  saved
}`},gf={id:`5658cd768af0cfcae70f66f69eab5a1f47657f446c922a166dcb4249182de2e6`,name:`FlxStudioSettingsUpdate`,kind:`mutation`,plugin:`flx-studio`,document:`mutation FlxStudioSettingsUpdate($input: FlxStudioSettingsUpdateInput!) {
  flxStudioSettingsUpdate(input: $input) {
    settings {
      ...FlxStudioSettingsRow
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxStudioSettingsRow on FlxStudioSettings {
  imageModel
  videoModel
  textModel
  maxCount
  maxBatch
  sharedPeople
}`},_f={id:`2b2f30d9b3b3929647767a5232da353836f4ffcc9bab3945162b4237ad8aa50a`,name:`FlxStudioStats`,kind:`query`,plugin:`flx-studio`,document:`query FlxStudioStats($days: Int = 30) {
  flxStudioStats(days: $days) {
    days
    image
    video
    failed
    cancelled
    pending
    users
    bytes
    spendTotal
    spendMedia
    spendText
    spendEstimated
    spendFrom
    logUrl
    daily {
      date
      image
      video
      failed
      cost
    }
    models {
      id
      label
      kind
      done
      failed
      cost
    }
    providers {
      id
      label
      done
      failed
      cost
    }
    people {
      userId
      name
      avatar
      image
      video
      cost
      lastAt {
        timestamp
      }
    }
    errors {
      itemId
      model
      provider
      error
      createdAt {
        timestamp
      }
    }
    budget {
      ...FlxStudioBudgetRow
    }
  }
}

fragment FlxStudioBudgetRow on FlxStudioBudget {
  period
  label
  limit
  spent
  pct
  over
}`},vf={id:`f3d78587f86d7f71592a658e92d7281ccb4626ba12a84ac511a444c7cd8df6ba`,name:`FlxStudioTemplateCreate`,kind:`mutation`,plugin:`flx-studio`,document:`mutation FlxStudioTemplateCreate($input: FlxStudioTemplateCreateInput!) {
  flxStudioTemplateCreate(input: $input) {
    templates {
      ...FlxStudioTemplateRow
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxStudioTemplateRow on FlxStudioTemplate {
  databaseId
  name
  prompt
  shared
  ownerId
  params {
    kind
    model
    aspect
    resolution
    quality
    size
    count
    duration
    audio
    mode
    refs {
      type
      id
      role
      name
      thumb
      photos
    }
  }
}`},yf={id:`ddb8a4be1c12b292124e41747f467cc316dbb805cd3949d366715dabf5be628e`,name:`FlxStudioTemplateDelete`,kind:`mutation`,plugin:`flx-studio`,document:`mutation FlxStudioTemplateDelete($input: FlxStudioTemplateDeleteInput!) {
  flxStudioTemplateDelete(input: $input) {
    templates {
      ...FlxStudioTemplateRow
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxStudioTemplateRow on FlxStudioTemplate {
  databaseId
  name
  prompt
  shared
  ownerId
  params {
    kind
    model
    aspect
    resolution
    quality
    size
    count
    duration
    audio
    mode
    refs {
      type
      id
      role
      name
      thumb
      photos
    }
  }
}`},bf={id:`2bacebe6d3f0fa55575f79f7abb0d22d42c7def0e3bf004c11657ff248dd3bcc`,name:`FlxStudioWorkspace`,kind:`query`,plugin:`flx-studio`,document:`query FlxStudioWorkspace {
  flxStudio {
    version
    userId
    userName
    canManage
    canLibrary
    aiMedia
    aiText
    setupUrl
    catalog {
      defaultImage
      defaultVideo
      providers {
        id
        label
        ready
      }
      models {
        id
        label
        kind
        routes
        providers
        auto
        aspects
        resolutions
        qualities
        durationMin
        durationMax
        durationDefault
        maxRefs
        maxCount
        mask
        prices {
          resolution
          usd
        }
      }
    }
    settings {
      ...FlxStudioSettingsRow
    }
    folders {
      ...FlxStudioFolderRow
    }
    people {
      ...FlxStudioPersonRow
    }
    refs {
      ...FlxStudioRefRow
    }
    templates {
      ...FlxStudioTemplateRow
    }
    budget {
      ...FlxStudioBudgetRow
    }
  }
}

fragment FlxStudioBudgetRow on FlxStudioBudget {
  period
  label
  limit
  spent
  pct
  over
}

fragment FlxStudioFolderRow on FlxStudioFolder {
  databaseId
  parentId
  name
  shared
  ownerId
}

fragment FlxStudioPersonRow on FlxStudioPerson {
  databaseId
  name
  ownerId
  photos {
    ...FlxStudioRefRow
  }
}

fragment FlxStudioRefRow on FlxStudioRef {
  databaseId
  personId
  name
  role
  url
  thumb
  mime
  width
  height
  saved
}

fragment FlxStudioSettingsRow on FlxStudioSettings {
  imageModel
  videoModel
  textModel
  maxCount
  maxBatch
  sharedPeople
}

fragment FlxStudioTemplateRow on FlxStudioTemplate {
  databaseId
  name
  prompt
  shared
  ownerId
  params {
    kind
    model
    aspect
    resolution
    quality
    size
    count
    duration
    audio
    mode
    refs {
      type
      id
      role
      name
      thumb
      photos
    }
  }
}`},xf={id:`e2807f6687f4281ce55d3071721c422d538fb19b31651bc7b8ac85363121cab5`,name:`FlxSubscriptionCancel`,kind:`mutation`,plugin:`flx-donate`,document:`mutation FlxSubscriptionCancel($id: Int!) {
  flxSubscriptionCancel(input: { id: $id }) {
    message
    errors {
      message
      field
    }
  }
}`},Sf={id:`fca51d9372f393736cd5c7f3cc3a6c6f76bc42c714907f05360f59ce43283d8b`,name:`FlxTaskCommentCreate`,kind:`mutation`,plugin:`flx-tasks`,document:`mutation FlxTaskCommentCreate($input: FlxTaskCommentCreateInput!) {
  flxTaskCommentCreate(input: $input) {
    comment {
      ...FlxTaskCommentRow
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxTaskCommentRow on FlxTaskComment {
  databaseId
  taskId
  authorId
  body
  createdAt {
    iso
  }
  editedAt {
    iso
  }
  files {
    ...FlxTaskFileRow
  }
}

fragment FlxTaskFileRow on FlxTaskFile {
  databaseId
  taskId
  commentId
  fieldId
  context
  uploaderId
  name
  mime
  size
  image
  hasThumb
  width
  height
  createdAt {
    iso
  }
}`},Cf={id:`f4712b3032ffaf4580393cf0e6234154fa1eb66399b12784aa29f29b625d34bd`,name:`FlxTaskCreate`,kind:`mutation`,plugin:`flx-tasks`,document:`mutation FlxTaskCreate($input: FlxTaskCreateInput!) {
  flxTaskCreate(input: $input) {
    task {
      ...FlxTaskRow
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxTaskRow on FlxTask {
  databaseId
  title
  kind
  status
  priority
  listId
  parentId
  startDate
  dueDate
  position
  creatorId
  createdAt {
    iso
  }
  updatedAt {
    iso
  }
  completedAt {
    iso
  }
  assigneeIds
  tagIds
  fieldValues
  commentCount
  fileCount
  subtaskCount
  agendaCount
  decisionCount
  coverFileId
  archived
  hasDescription
}`},wf={id:`157053946bdf55aa4bf5f22a676119ec48e7bbe04c053867b7e0eedb11e04ec2`,name:`FlxTaskDelete`,kind:`mutation`,plugin:`flx-tasks`,document:`mutation FlxTaskDelete($input: FlxTaskDeleteInput!) {
  flxTaskDelete(input: $input) {
    deletedId
    errors {
      code
      message
      field
    }
  }
}`},Tf={id:`fa1d3f71ca31ab2a7b72c1a987e295f209d6564e8a68e3643dee354a44544ecf`,name:`FlxTaskDetail`,kind:`query`,plugin:`flx-tasks`,document:`query FlxTaskDetail($id: ID!) {
  flxTask(id: $id) {
    ...FlxTaskScreen
  }
}

fragment FlxTaskCommentRow on FlxTaskComment {
  databaseId
  taskId
  authorId
  body
  createdAt {
    iso
  }
  editedAt {
    iso
  }
  files {
    ...FlxTaskFileRow
  }
}

fragment FlxTaskFileRow on FlxTaskFile {
  databaseId
  taskId
  commentId
  fieldId
  context
  uploaderId
  name
  mime
  size
  image
  hasThumb
  width
  height
  createdAt {
    iso
  }
}

fragment FlxTaskRow on FlxTask {
  databaseId
  title
  kind
  status
  priority
  listId
  parentId
  startDate
  dueDate
  position
  creatorId
  createdAt {
    iso
  }
  updatedAt {
    iso
  }
  completedAt {
    iso
  }
  assigneeIds
  tagIds
  fieldValues
  commentCount
  fileCount
  subtaskCount
  agendaCount
  decisionCount
  coverFileId
  archived
  hasDescription
}

fragment FlxTaskScreen on FlxTask {
  ...FlxTaskRow
  description
  role
  watching
  watcherIds
  depth
  depthLimit
  parent {
    databaseId
    title
  }
  comments {
    ...FlxTaskCommentRow
  }
  activity {
    databaseId
    userId
    action
    data
    createdAt {
      iso
    }
  }
  attachments {
    ...FlxTaskFileRow
  }
  children {
    ...FlxTaskRow
    description
  }
  subtree {
    ...FlxTaskRow
  }
  childFiles {
    taskId
    files {
      ...FlxTaskFileRow
    }
  }
}`},Ef={id:`d357c8fdb6c372508b17bb93fa22ec80224c0ff43854104149816d70a9e80870`,name:`FlxTaskNotificationsRead`,kind:`mutation`,plugin:`flx-tasks`,document:`mutation FlxTaskNotificationsRead($input: FlxTaskNotificationsReadInput!) {
  flxTaskNotificationsRead(input: $input) {
    unread
    errors {
      code
      message
      field
    }
  }
}`},Df={id:`004e85b9237b995957f75c2cfe2a996f5d2de6ca98b31c98511cb403df800ae3`,name:`FlxTaskUpdate`,kind:`mutation`,plugin:`flx-tasks`,document:`mutation FlxTaskUpdate($input: FlxTaskUpdateInput!) {
  flxTaskUpdate(input: $input) {
    task {
      ...FlxTaskRow
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxTaskRow on FlxTask {
  databaseId
  title
  kind
  status
  priority
  listId
  parentId
  startDate
  dueDate
  position
  creatorId
  createdAt {
    iso
  }
  updatedAt {
    iso
  }
  completedAt {
    iso
  }
  assigneeIds
  tagIds
  fieldValues
  commentCount
  fileCount
  subtaskCount
  agendaCount
  decisionCount
  coverFileId
  archived
  hasDescription
}`},Of={id:`7c644e53f296f0dbf859b7bfcb4748e8c5be3ef891474fb47a262a2cd993be7a`,name:`FlxTaskUpdateDetail`,kind:`mutation`,plugin:`flx-tasks`,document:`mutation FlxTaskUpdateDetail($input: FlxTaskUpdateInput!) {
  flxTaskUpdate(input: $input) {
    task {
      ...FlxTaskScreen
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxTaskCommentRow on FlxTaskComment {
  databaseId
  taskId
  authorId
  body
  createdAt {
    iso
  }
  editedAt {
    iso
  }
  files {
    ...FlxTaskFileRow
  }
}

fragment FlxTaskFileRow on FlxTaskFile {
  databaseId
  taskId
  commentId
  fieldId
  context
  uploaderId
  name
  mime
  size
  image
  hasThumb
  width
  height
  createdAt {
    iso
  }
}

fragment FlxTaskRow on FlxTask {
  databaseId
  title
  kind
  status
  priority
  listId
  parentId
  startDate
  dueDate
  position
  creatorId
  createdAt {
    iso
  }
  updatedAt {
    iso
  }
  completedAt {
    iso
  }
  assigneeIds
  tagIds
  fieldValues
  commentCount
  fileCount
  subtaskCount
  agendaCount
  decisionCount
  coverFileId
  archived
  hasDescription
}

fragment FlxTaskScreen on FlxTask {
  ...FlxTaskRow
  description
  role
  watching
  watcherIds
  depth
  depthLimit
  parent {
    databaseId
    title
  }
  comments {
    ...FlxTaskCommentRow
  }
  activity {
    databaseId
    userId
    action
    data
    createdAt {
      iso
    }
  }
  attachments {
    ...FlxTaskFileRow
  }
  children {
    ...FlxTaskRow
    description
  }
  subtree {
    ...FlxTaskRow
  }
  childFiles {
    taskId
    files {
      ...FlxTaskFileRow
    }
  }
}`},kf={id:`a2c919c298da71f1634726a7c85c4344cf85f3602cbf54e4175bd8e45578e9b5`,name:`FlxTaskWatch`,kind:`mutation`,plugin:`flx-tasks`,document:`mutation FlxTaskWatch($input: FlxTaskWatchInput!) {
  flxTaskWatch(input: $input) {
    watcherIds
    errors {
      code
      message
      field
    }
  }
}`},Af={id:`82a77154cc559fdb176a8880985bf3a64706b404515780458ee98ec4b66f3870`,name:`FlxThemeMigrate`,kind:`mutation`,plugin:`fluxwp`,document:`mutation FlxThemeMigrate($input: FlxThemeMigrateInput!) {
  flxThemeMigrate(input: $input) {
    log
    errors {
      code
      message
      field
    }
  }
}`},jf={id:`fc5031368340a38a66f0982b81b94cbed677d41d75d84f75da83d39cbf71af4e`,name:`FlxThemeMigrationSources`,kind:`query`,plugin:`fluxwp`,document:`query FlxThemeMigrationSources {
  flxThemeMigrationSources {
    stylesheet
    lastRun {
      label
    }
  }
}`},Mf={id:`3ed6b0ac119ee2d69851b315aa6bf0e730f23ff9b8a1b58d8df96549912a99fb`,name:`FlxThemePayLogosSave`,kind:`mutation`,plugin:`fluxwp`,document:`mutation FlxThemePayLogosSave($input: FlxThemePayLogosSaveInput!) {
  flxThemePayLogosSave(input: $input) {
    logos {
      ...FlxThemePayLogosFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxThemePayLogoRow on FlxThemePayLogo {
  key
  label
  url
  chip
}

fragment FlxThemePayLogosFields on FlxThemePayLogos {
  automatic
  current {
    ...FlxThemePayLogoRow
  }
  builtin {
    ...FlxThemePayLogoRow
  }
  automaticList {
    ...FlxThemePayLogoRow
  }
}`},Nf={id:`60f97b392adcc80d2ba7b3dcb7031f8bfe5f4b2daf5323f35c7bde9e0b321ab6`,name:`FlxThemeSettings`,kind:`query`,plugin:`fluxwp`,document:`query FlxThemeSettings {
  flxThemeSettings {
    ...FlxThemeSettingsFields
  }
  pages(
    first: 100
    where: { status: PUBLISH, orderby: { field: TITLE, order: ASC } }
  ) {
    nodes {
      databaseId
      title
    }
  }
  flxThemePayLogos {
    ...FlxThemePayLogosFields
  }
}

fragment FlxThemePayLogoRow on FlxThemePayLogo {
  key
  label
  url
  chip
}

fragment FlxThemePayLogosFields on FlxThemePayLogos {
  automatic
  current {
    ...FlxThemePayLogoRow
  }
  builtin {
    ...FlxThemePayLogoRow
  }
  automaticList {
    ...FlxThemePayLogoRow
  }
}

fragment FlxThemeSettingsFields on FlxThemeSettings {
  visibility
  comingSoonTitle
  comingSoonText
  storeNoticeTitle
  storeNoticeText
  storeNoticeTitleDefault
  storeNoticeTextDefault
  contactEmail
  siteType
  pattern
  tableHead
  newsIntro
  darkMode
  animations
  pagination
  activeCard
  activeCampaign
  cookieEnabled
  cookieTitle
  cookieText
  cookieAccept
  cookieReject
  cookieMore
  cookiePage
  cookiePosition
  cookieRevision
  ga4Id
  gaMode
  consentScripts
  bankHolder
  bankIban
  bankInUse
  woocommerceActive
  activeCardAvailable
  canEditScripts
  presetsUrl
  authStyle
  authLogo
  authTitle
  authTitleDefault
  authText
  authImage
  authImageUrl
  authBadge
  authPanelTitle
  authPanelText
  campaigns {
    databaseId
    title
  }
}`},Pf={id:`6640eee1f357ca94b5ffe773207cecd85fc4f02a85b366c790e0d514136a4783`,name:`FlxThemeSettingsSave`,kind:`mutation`,plugin:`fluxwp`,document:`mutation FlxThemeSettingsSave($input: FlxThemeSettingsSaveInput!) {
  flxThemeSettingsSave(input: $input) {
    settings {
      ...FlxThemeSettingsFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxThemeSettingsFields on FlxThemeSettings {
  visibility
  comingSoonTitle
  comingSoonText
  storeNoticeTitle
  storeNoticeText
  storeNoticeTitleDefault
  storeNoticeTextDefault
  contactEmail
  siteType
  pattern
  tableHead
  newsIntro
  darkMode
  animations
  pagination
  activeCard
  activeCampaign
  cookieEnabled
  cookieTitle
  cookieText
  cookieAccept
  cookieReject
  cookieMore
  cookiePage
  cookiePosition
  cookieRevision
  ga4Id
  gaMode
  consentScripts
  bankHolder
  bankIban
  bankInUse
  woocommerceActive
  activeCardAvailable
  canEditScripts
  presetsUrl
  authStyle
  authLogo
  authTitle
  authTitleDefault
  authText
  authImage
  authImageUrl
  authBadge
  authPanelTitle
  authPanelText
  campaigns {
    databaseId
    title
  }
}`},Ff={id:`2319101e3a871af11052c6fe8dcae1de118834cc9f13b232bd573001daca537c`,name:`FlxThemeSystem`,kind:`query`,plugin:`fluxwp`,document:`query FlxThemeSystem {
  flxThemeSystem {
    checkedAt {
      iso
      timestamp
      label
    }
    checks {
      id
      source
      sourceLabel
      group
      label
      status
      message
      actionUrl
      actionLabel
    }
    fixLogAvailable
    fixLog {
      time {
        timestamp
        label
      }
      user
      label
      value
      before
      after
      success
      message
    }
  }
}`},If={id:`6e0581a093a6fb2e6d64ce1b0593084601ea747a2d76b9a7b8d690994d65b585`,name:`FlxTwoFactorReset`,kind:`mutation`,plugin:`flx-admin`,document:`mutation FlxTwoFactorReset($input: FlxTwoFactorResetInput!) {
  flxTwoFactorReset(input: $input) {
    settings {
      ...FlxTwoFactorFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxTwoFactorFields on FlxTwoFactor {
  enabled
  customers
  remind
  graceDays
  trustedDays
  methods {
    key
    label
    description
    enabled
    available
    hint
    setupUrl
  }
  roles {
    key
    label
    required
    people
    protected
  }
  people {
    databaseId
    name
    email
    roleLabel
    methods
    required
    dueAt
    isSelf
    canReset
    editUrl
  }
  peopleTotal
  peopleProtected
  customersProtected
  selfProtected
  selfUrl
}`},Lf={id:`6e2da457b23f7573f7fb98b1d8ef9d1f018195010fd99b430d0a140811bf4ab1`,name:`FlxTwoFactorSave`,kind:`mutation`,plugin:`flx-admin`,document:`mutation FlxTwoFactorSave($input: FlxTwoFactorSaveInput!) {
  flxTwoFactorSave(input: $input) {
    settings {
      ...FlxTwoFactorFields
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxTwoFactorFields on FlxTwoFactor {
  enabled
  customers
  remind
  graceDays
  trustedDays
  methods {
    key
    label
    description
    enabled
    available
    hint
    setupUrl
  }
  roles {
    key
    label
    required
    people
    protected
  }
  people {
    databaseId
    name
    email
    roleLabel
    methods
    required
    dueAt
    isSelf
    canReset
    editUrl
  }
  peopleTotal
  peopleProtected
  customersProtected
  selfProtected
  selfUrl
}`},Rf={id:`988d83eebb312c1a5d6043b1ca9b73da87ca297e60dce0f2442f78ebf49df902`,name:`FlxUserActivity`,kind:`query`,plugin:`flx-admin`,document:`query FlxUserActivity($userId: Int!, $first: Int = 30, $after: String) {
  flxUserActivity(userId: $userId, first: $first, after: $after) {
    nodes {
      id
      at
      action
      label
      title
      objectType
      url
      source
      ip
    }
    pageInfo {
      hasNextPage
      endCursor
    }
    totalCount
  }
}`},zf={id:`410fe969c4424a3023dc2bcb242531f2c2565fd06c5ab5572388c29053710eb6`,name:`FlxUsersPassword`,kind:`mutation`,plugin:`flx-admin`,document:`mutation FlxUsersPassword($input: FlxUsersPasswordInput!) {
  flxUsersPassword(input: $input) {
    changed
    skipped
    errors {
      code
      message
      field
    }
  }
}`},Bf={id:`3ad4b66f959d0fd6c8424508a1da33f7ca66f11ebfb656cca244ac481a2cc684`,name:`FlxUsersScreen`,kind:`query`,plugin:`flx-admin`,document:`query FlxUsersScreen($search: String, $role: String, $org: Int, $orderby: String, $order: String, $status: String, $first: Int = 20, $after: String) {
  flxUsers(
    search: $search
    role: $role
    org: $org
    orderby: $orderby
    order: $order
    status: $status
    first: $first
    after: $after
  ) {
    nodes {
      ...FlxUserRow
    }
    pageInfo {
      hasNextPage
      endCursor
    }
    totalCount
  }
  flxUserRoles {
    key
    label
    count
    flux
    assignable
  }
  flxUserCount
  flxUserInactiveCount
  flxRoleOrgs {
    id
    name
  }
}

fragment FlxRoleMemberRow on FlxRoleMember {
  databaseId
  name
  email
  phone {
    display
    e164
  }
  editUrl
  referralLink
}

fragment FlxRolePersonRow on FlxRoleMember {
  ...FlxRoleMemberRow
  firstName
  lastName
  role
  roleLabel
  admin
  org {
    id
    name
  }
  iban
  ibanHolder
}

fragment FlxUserRow on FlxRoleMember {
  ...FlxRolePersonRow
  login
  registered
  wpRole
  roleNames
  deleteUrl
  isSelf
  active
  inactiveSince
  lastLogin
  lastSeen
  statusBlock
  panelAccess {
    default
    override
    effective
    fixed
  }
  appAccess {
    default
    override
    effective
    fixed
  }
  mustChangePassword
  accessBlock
}`},Vf={id:`497a80979cff32c3bfb2c20fbeecbdfa9b0217742ad9bb4f3902518bd1137d4d`,name:`FlxUsersSetAccess`,kind:`mutation`,plugin:`flx-admin`,document:`mutation FlxUsersSetAccess($input: FlxUsersSetAccessInput!) {
  flxUsersSetAccess(input: $input) {
    changed
    skipped
    errors {
      code
      message
      field
    }
  }
}`},Hf={id:`3801cab74674f8530bcd8331cd2df3b29f928355930a3f45221f99d083049afe`,name:`FlxUsersSetActive`,kind:`mutation`,plugin:`flx-admin`,document:`mutation FlxUsersSetActive($input: FlxUsersSetActiveInput!) {
  flxUsersSetActive(input: $input) {
    changed
    skipped
    errors {
      code
      message
      field
    }
  }
}`},Uf={id:`6fe9584a303b4eed4c5941d0932aca1e133f22794c41b04046e058d4d195d227`,name:`FlxUsersSetRole`,kind:`mutation`,plugin:`flx-admin`,document:`mutation FlxUsersSetRole($input: FlxUsersSetRoleInput!) {
  flxUsersSetRole(input: $input) {
    changed
    skipped
    errors {
      code
      message
      field
    }
  }
}`},Wf={id:`3b302e1658cbd0be2df949e041acd18026dfe171eb43cf850e998a3590b1eab6`,name:`FlxViewer`,kind:`query`,plugin:`flx-graphql`,document:`query FlxViewer {
  flxViewer {
    loggedIn
    databaseId
    name
    isAdmin
    capabilities
  }
}`},Gf={id:`a722ff87a9ced30ef1b3cd860906049dfb55ce9de492e09647f12fa6702e6897`,name:`FlxWikiGuidesImport`,kind:`mutation`,plugin:`flx-wiki`,document:`mutation FlxWikiGuidesImport {
  flxWikiGuidesImport(input: {  }) {
    result {
      created
      updated
      skipped
    }
    errors {
      code
      message
      field
    }
  }
}`},Kf={id:`d2e33bfc675984497dcf47d59db70aa05a8a9704a6c16ab10dc7b460f4253382`,name:`FlxWikiPageEdit`,kind:`query`,plugin:`flx-wiki`,document:`query FlxWikiPageEdit($id: ID!) {
  flxWikiPage(id: $id) {
    ...FlxWikiPageRow
    markdown
  }
}

fragment FlxWikiPageRow on FlxWikiPage {
  id
  databaseId
  title
  slug
  path
  status
  summary
  excerpt
  parentId
  menuOrder
  section {
    ...FlxWikiSectionRow
  }
  url
  markdownUrl
  modified {
    iso
    label
    relative
  }
  readMinutes
  editUrl
  canEdit
}

fragment FlxWikiSectionRow on FlxWikiSection {
  databaseId
  slug
  name
  description
  order
  pageCount
  url
}`},qf={id:`438ecf2d6813eff8606ac244eed7b25027e8df9f8126c21e56be54b6f7342f95`,name:`FlxWikiPages`,kind:`query`,plugin:`flx-wiki`,document:`query FlxWikiPages($first: Int = 20, $after: String, $search: String, $statuses: [FlxWikiPageStatus!], $section: String) {
  flxWikiPages(
    first: $first
    after: $after
    search: $search
    statuses: $statuses
    section: $section
  ) {
    nodes {
      ...FlxWikiPageRow
    }
    pageInfo {
      hasNextPage
      endCursor
    }
    totalCount
  }
}

fragment FlxWikiPageRow on FlxWikiPage {
  id
  databaseId
  title
  slug
  path
  status
  summary
  excerpt
  parentId
  menuOrder
  section {
    ...FlxWikiSectionRow
  }
  url
  markdownUrl
  modified {
    iso
    label
    relative
  }
  readMinutes
  editUrl
  canEdit
}

fragment FlxWikiSectionRow on FlxWikiSection {
  databaseId
  slug
  name
  description
  order
  pageCount
  url
}`},Jf={id:`1663d5b4943b6f754178ebe061036a5405310c8c28eb1b12fe49d3975da909af`,name:`FlxWikiPageSave`,kind:`mutation`,plugin:`flx-wiki`,document:`mutation FlxWikiPageSave($input: FlxWikiPageSaveInput!) {
  flxWikiPageSave(input: $input) {
    page {
      ...FlxWikiPageRow
      markdown
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxWikiPageRow on FlxWikiPage {
  id
  databaseId
  title
  slug
  path
  status
  summary
  excerpt
  parentId
  menuOrder
  section {
    ...FlxWikiSectionRow
  }
  url
  markdownUrl
  modified {
    iso
    label
    relative
  }
  readMinutes
  editUrl
  canEdit
}

fragment FlxWikiSectionRow on FlxWikiSection {
  databaseId
  slug
  name
  description
  order
  pageCount
  url
}`},Yf={id:`45ad148e9015ca73a0a7a6b29bdfcd06d601810ba382f318ba7ca618f3bc781b`,name:`FlxWikiPageTrash`,kind:`mutation`,plugin:`flx-wiki`,document:`mutation FlxWikiPageTrash($input: FlxWikiPageTrashInput!) {
  flxWikiPageTrash(input: $input) {
    trashedId
    errors {
      code
      message
      field
    }
  }
}`},Xf={id:`0b8b7593708daa39f4935d849e0dcbba9c50bc5f2ebd1400ac7c45646f80a0ac`,name:`FlxWikiPreview`,kind:`mutation`,plugin:`flx-wiki`,document:`mutation FlxWikiPreview($input: FlxWikiPreviewInput!) {
  flxWikiPreview(input: $input) {
    rendered {
      html
      toc {
        level
        id
        text
      }
    }
    errors {
      code
      message
      field
    }
  }
}`},Zf={id:`a81958793c487ce071f1c2c4f7f0bd8dc214be127573eb1b85123934c08cebbd`,name:`FlxWikiScreen`,kind:`query`,plugin:`flx-wiki`,document:`query FlxWikiScreen {
  flxWikiOverview {
    homeUrl
    siteUrl
    base
    llmsUrl
    llmsFullUrl
    searchApi
    mcpEnabled
    mcpTools
    aiInstalled
    aiReady
    guideCount
    publishedCount
    defaultTitle
    defaultIntro
    newPageUrl
  }
  flxSettings {
    wiki {
      ...FlxWikiSettingsFields
    }
  }
  flxWikiSections {
    ...FlxWikiSectionRow
  }
}

fragment FlxWikiSectionRow on FlxWikiSection {
  databaseId
  slug
  name
  description
  order
  pageCount
  url
}

fragment FlxWikiSettingsFields on FlxSettingsWiki {
  enabled
  title
  intro
  base
  aiLinks
  editLink
  accent
  width
  nav
  toc
  ask
  askLimit
}`},Qf={id:`e960c92aac1edd40038d31da2506df2a0ac83b057a92d2fd3cae3af316118156`,name:`FlxWikiSectionDelete`,kind:`mutation`,plugin:`flx-wiki`,document:`mutation FlxWikiSectionDelete($input: FlxWikiSectionDeleteInput!) {
  flxWikiSectionDelete(input: $input) {
    deletedId
    errors {
      code
      message
      field
    }
  }
}`},$f={id:`8f83641d5dd64bd14dedc7cb6097a02bdc1daa0e13c7b34dfda0f50d8cefc258`,name:`FlxWikiSectionSave`,kind:`mutation`,plugin:`flx-wiki`,document:`mutation FlxWikiSectionSave($input: FlxWikiSectionSaveInput!) {
  flxWikiSectionSave(input: $input) {
    section {
      ...FlxWikiSectionRow
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxWikiSectionRow on FlxWikiSection {
  databaseId
  slug
  name
  description
  order
  pageCount
  url
}`},ep={id:`e95a30e9de1775e201bc99018b23d52eb77faed64ff768b865e5ad647509110f`,name:`FlxWikiSettingsSave`,kind:`mutation`,plugin:`flx-wiki`,document:`mutation FlxWikiSettingsSave($input: FlxSettingsUpdateInput!) {
  flxSettingsUpdate(input: $input) {
    settings {
      wiki {
        ...FlxWikiSettingsFields
      }
    }
    errors {
      code
      message
      field
    }
  }
}

fragment FlxWikiSettingsFields on FlxSettingsWiki {
  enabled
  title
  intro
  base
  aiLinks
  editLink
  accent
  width
  nav
  toc
  ask
  askLimit
}`},tp={id:`69a3c84c1667538d92545f46e1c9ca1c50bee5fbb3154e584c804edbfb5b839e`,name:`FlxWikiTree`,kind:`query`,plugin:`flx-wiki`,document:`query FlxWikiTree {
  flxWikiTree {
    section {
      ...FlxWikiSectionRow
    }
    pages {
      depth
      page {
        databaseId
        title
        path
        excerpt
        url
      }
    }
  }
}

fragment FlxWikiSectionRow on FlxWikiSection {
  databaseId
  slug
  name
  description
  order
  pageCount
  url
}`};export{Q as $,$i as $a,ec as $c,ed as $d,ef as $f,ci as $i,el as $l,Qt as $n,$a as $o,tp as $p,$n as $r,es as $s,Qe as $t,eu as $u,k as A,jr as Aa,js as Ac,ju as Ad,jd as Af,zr as Ai,jc as Al,kt as An,Aa as Ao,Mf as Ap,An as Ar,Mo as As,ke as At,Ml as Au,z as B,Bi as Ba,Vs as Bc,Vu as Bd,Vd as Bf,Jr as Bi,Vc as Bl,zt as Bn,Ba as Bo,Hf as Bp,Bn as Br,Ho as Bs,Ie as Bt,Vl as Bu,S as C,Mi as Ca,ws as Cc,wu as Cd,wd as Cf,Cr as Ci,Tc as Cl,St as Cn,Ca as Co,Tf as Cp,Cn as Cr,wo as Cs,xe as Ct,wl as Cu,E as D,Or as Da,Os as Dc,Ou as Dd,Od as Df,Ir as Di,Oc as Dl,Et as Dn,Ta as Do,kf as Dp,Dn as Dr,Oo as Ds,Ee as Dt,kl as Du,T as E,Dr as Ea,Ds as Ec,Du as Ed,Dd as Ef,Nr as Ei,Dc as El,Tt as En,Da as Eo,Of as Ep,En as Er,Do as Es,Te as Et,Dl as Eu,P as F,Fi as Fa,Is as Fc,Nu as Fd,Id as Ff,Wr as Fi,Ic as Fl,Pt as Fn,Fa as Fo,Lf as Fp,Fn as Fr,Lo as Fs,Pe as Ft,Il as Fu,W as G,Gi as Ga,Ks as Gc,Ku as Gd,Kd as Gf,$r as Gi,Kc as Gl,Wt as Gn,Ga as Go,Jf as Gp,Gn as Gr,qo as Gs,We as Gt,Kl as Gu,V as H,Hi as Ha,Us as Hc,Uu as Hd,Ud as Hf,Zr as Hi,Uc as Hl,Vt as Hn,Ha as Ho,Wf as Hp,Hn as Hr,Wo as Hs,He as Ht,Ul as Hu,F as I,Ii as Ia,Ls as Ic,Lu as Id,Ld as If,Gr as Ii,Rc as Il,Ft as In,Ia as Io,Rf as Ip,In as Ir,Ro as Is,Fe as It,Ll as Iu,q as J,Ji as Ja,Ys as Jc,Yu as Jd,Yd as Jf,ri as Ji,Yc as Jl,qt as Jn,Ja as Jo,Xf as Jp,Jn as Jr,ko as Js,Je as Jt,Yl as Ju,G as K,Ki as Ka,qs as Kc,qu as Kd,qd as Kf,ei as Ki,qc as Kl,Gt as Kn,Ka as Ko,Yf as Kp,Kn as Kr,Jo as Ks,Ge as Kt,ql as Ku,I as L,Li as La,Rs as Lc,Ru as Ld,Rd as Lf,Kr as Li,Lc as Ll,It as Ln,La as Lo,zf as Lp,Ln as Lr,zo as Ls,Le as Lt,zl as Lu,j as M,Pr as Ma,Ps as Mc,Pu as Md,Nd as Mf,Vr as Mi,Pc as Ml,jt as Mn,Ma as Mo,Pf as Mp,Mn as Mr,Po as Ms,je as Mt,Nl as Mu,M as N,Fr as Na,Fs as Nc,Fu as Nd,Pd as Nf,Hr as Ni,Mc as Nl,Mt as Nn,Na as No,Ff as Np,Nn as Nr,Fo as Ns,Me as Nt,Pl as Nu,D as O,kr as Oa,ks as Oc,ku as Od,kd as Of,Lr as Oi,kc as Ol,Dt as On,Oa as Oo,Af as Op,On as Or,Ao as Os,De as Ot,Ol as Ou,N as P,Pi as Pa,Ns as Pc,Iu as Pd,Fd as Pf,Ur as Pi,Fc as Pl,Nt as Pn,Pa as Po,If as Pp,Pn as Pr,Io as Ps,Ne as Pt,Fl as Pu,Z as Q,Qi as Qa,$s as Qc,$u as Qd,$d as Qf,si as Qi,$c as Ql,Zt as Qn,Qa as Qo,ep as Qp,Qn as Qr,$o as Qs,Ze as Qt,$l as Qu,L as R,Ri as Ra,zs as Rc,zu as Rd,zd as Rf,qr as Ri,zc as Rl,Lt as Rn,Ra as Ro,Bf as Rp,Rn as Rr,Bo as Rs,ze as Rt,Bl as Ru,x as S,ji as Sa,Cs as Sc,Cu as Sd,Cd as Sf,Sr as Si,Cc as Sl,xt as Sn,_a as So,wf as Sp,Sn as Sr,Co as Ss,Se as St,Sl as Su,w as T,Er as Ta,Es as Tc,Eu as Td,Ed as Tf,wr as Ti,Ec as Tl,wt as Tn,Ea as To,Df as Tp,Tn as Tr,Eo as Ts,we as Tt,El as Tu,H as U,Ui as Ua,Ws as Uc,Wu as Ud,Wd as Uf,Qr as Ui,Wc as Ul,Ht as Un,Ua as Uo,Gf as Up,Un as Ur,Go as Us,Ue as Ut,Wl as Uu,B as V,Vi as Va,Hs as Vc,Hu as Vd,Hd as Vf,Xr as Vi,Hc as Vl,Bt as Vn,Va as Vo,Uf as Vp,Vn as Vr,Uo as Vs,Re as Vt,Hl as Vu,U as W,Wi as Wa,Gs as Wc,Gu as Wd,Gd as Wf,ti as Wi,Gc as Wl,Ut as Wn,Wa as Wo,Kf as Wp,Wn as Wr,Ko as Ws,Ve as Wt,Gl as Wu,Y as X,Xi as Xa,Zs as Xc,Zu as Xd,Zd as Xf,ai as Xi,Zc as Xl,Yt as Xn,Ya as Xo,Qf as Xp,Xn as Xr,Zo as Xs,qe as Xt,Zl as Xu,J as Y,Yi as Ya,Xs as Yc,Xu as Yd,Xd as Yf,ii as Yi,Xc as Yl,Jt as Yn,Xa as Yo,Zf as Yp,Yn as Yr,Xo as Ys,Ye as Yt,Xl as Yu,X as Z,Zi as Za,Qs as Zc,Qu as Zd,Qd as Zf,oi as Zi,Qc as Zl,Xt as Zn,Za as Zo,$f as Zp,Zn as Zr,Qo as Zs,Xe as Zt,Ql as Zu,g as _,Ei as _a,vs as _c,vu as _d,vd as _f,_r as _i,vc as _l,gt as _n,va as _o,yf as _p,_n as _r,vo as _s,ge as _t,vl as _u,i as a,mi as aa,os as ac,ou as ad,od as af,ar as ai,oc as al,it as an,aa as ao,af as ap,an as ar,ao as as,ie as at,ol as au,y as b,ki as ba,xs as bc,xu as bd,xd as bf,xr as bi,bc as bl,yt as bn,xa as bo,Sf as bp,vn as br,xo as bs,ye as bt,xl as bu,s as c,_i as ca,ls as cc,lu as cd,ld as cf,cr as ci,lc as cl,st as cn,ca as co,uf as cp,cn as cr,co as cs,se as ct,ul as cu,d,bi as da,fs as dc,fu as dd,fd as df,dr as di,fc as dl,ut as dn,da as do,pf as dp,dn as dr,fo as ds,de as dt,fl as du,ui as ea,ts as ec,tu as ed,td as ef,tr as ei,tc as el,$e as en,ea as eo,tf as ep,$t as er,eo as es,$ as et,tl as eu,u as f,Si as fa,ps as fc,pu as fd,pd as ff,fr as fi,pc as fl,ft as fn,fa as fo,mf as fp,fn as fr,po as fs,fe as ft,pl as fu,m as g,Ti as ga,_s as gc,_u as gd,gd as gf,gr as gi,_c as gl,ht as gn,ga as go,vf as gp,gn as gr,_o as gs,he as gt,_l as gu,h,wi as ha,gs as hc,gu as hd,_d as hf,hr as hi,gc as hl,mt as hn,ha as ho,_f as hp,hn as hr,go as hs,me as ht,gl as hu,r as i,pi as ia,as as ic,au as id,ad as if,ir as ii,ac as il,rt as in,ia as io,rf as ip,rn as ir,io as is,re as it,al as iu,A as j,Mr as ja,Ms as jc,Mu as jd,Md as jf,Br as ji,Nc as jl,At as jn,ja as jo,Nf as jp,jn as jr,No as js,Ae as jt,Al as ju,O as k,Ar as ka,As as kc,Au as kd,Ad as kf,Rr as ki,Ac as kl,Ot as kn,ka as ko,jf as kp,kn as kr,jo as ks,Oe as kt,jl as ku,c as l,vi as la,us as lc,uu as ld,ud as lf,lr as li,uc as ll,ct as ln,la as lo,df as lp,ln as lr,lo as ls,ce as lt,ll as lu,p as m,Ci as ma,hs as mc,hu as md,hd as mf,mr as mi,mc as ml,pt as mn,ma as mo,gf as mp,mn as mr,ho as ms,ue as mt,hl as mu,t as n,di as na,rs as nc,ru as nd,rd as nf,rr as ni,rc as nl,tt as nn,na as no,sf as np,tn as nr,no as ns,te as nt,rl as nu,a as o,hi as oa,ss as oc,su as od,sd as of,or as oi,sc as ol,at as on,sa as oo,of as op,on as or,oo as os,oe as ot,sl as ou,f as p,xi as pa,ms as pc,mu as pd,md as pf,pr as pi,hc as pl,dt as pn,pa as po,hf as pp,pn as pr,mo as ps,pe as pt,ml as pu,K as q,qi as qa,Js as qc,Ju as qd,Jd as qf,ni as qi,Jc as ql,Kt as qn,qa as qo,qf as qp,qn as qr,Yo as qs,Ke as qt,Jl as qu,n as r,fi as ra,is as rc,iu as rd,id as rf,er as ri,ic as rl,nt as rn,ra as ro,cf as rp,nn as rr,ro as rs,ne as rt,il as ru,o as s,gi as sa,cs as sc,cu as sd,cd as sf,sr as si,cc as sl,ot as sn,oa as so,lf as sp,sn as sr,so as ss,ae as st,cl as su,e as t,li as ta,ns as tc,nu as td,nd as tf,nr as ti,nc as tl,et as tn,ta as to,nf as tp,en as tr,to as ts,ee as tt,nl as tu,l as u,yi as ua,ds as uc,du as ud,dd as uf,ur as ui,dc as ul,lt as un,ua as uo,ff as up,un as ur,uo as us,le as ut,dl as uu,_ as v,Di as va,ys as vc,yu as vd,yd as vf,yr as vi,yc as vl,_t as vn,ya as vo,bf as vp,yn as vr,yo as vs,_e as vt,yl as vu,C as w,Ni as wa,Ts as wc,Tu as wd,Td as wf,Tr as wi,wc as wl,Ct as wn,wa as wo,Ef as wp,wn as wr,To as ws,Ce as wt,Tl as wu,b as x,Ai as xa,Ss as xc,Su as xd,Sd as xf,vr as xi,Sc as xl,bt as xn,Sa as xo,Cf as xp,xn as xr,So as xs,be as xt,Cl as xu,v as y,Oi as ya,bs as yc,bu as yd,bd as yf,br as yi,xc as yl,vt as yn,ba as yo,xf as yp,bn as yr,bo as ys,ve as yt,bl as yu,R as z,zi as za,Bs as zc,Bu as zd,Bd as zf,Yr as zi,Bc as zl,Rt as zn,za as zo,Vf as zp,zn as zr,Vo as zs,Be as zt,Rl as zu};