// Sol alttaki hesap kartı: kendi avatarın, adın, rolün ve site. Tıklayınca hesap menüsü yukarı açılır
// (profil, hesap değiştir, site ekle, ayarlar, çıkış).
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle, ChevronsUpDown, ExternalLink, LogOut, Plus, Settings, UserRound } from 'lucide-react';
import { accountsStore, brand, platform, type Account } from '@fluxwp/core';
import { useMe } from '@fluxwp/runtime';
import { useQueryClient } from '@tanstack/react-query';
import { Avatar, useOverlay } from '@fluxwp/ui';
import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@fluxwp/ui/reui';
import { useAccounts } from '../state/hooks';
import { homeRoute, useRoute } from '../state/route';
import { logoutAccount } from '../lib/logout';
import { webUI } from '@fluxwp/render-web';

export function AccountCard({ active }: { active: Account }) {
  const { t } = useTranslation();
  const { accounts } = useAccounts();
  const me = useMe().data;
  const go = useRoute((s) => s.go);
  const qc = useQueryClient();
  const ui = webUI((key) => t(key));
  const [open, setOpen] = useState(false);

  // In a narrow window the menu is a sheet over the page: the embedded web view steps aside.
  useEffect(() => (open && window.innerWidth < 783 ? useOverlay.getState().pushOverlay() : undefined), [open]);

  const pick = async (a: Account) => {
    if (a.id === active.id) return;
    await accountsStore.getState().setActive(a.id);
    go(homeRoute());
    void qc.invalidateQueries({ queryKey: [a.id] });
  };
  const logout = async () => {
    if (!await ui.confirm({ title: t('accounts.logout'), body: t('settings.logoutConfirm', { site: active.siteName }), ok: t('accounts.logout'), tone: 'danger' })) return;
    try {
      await logoutAccount(active);
      go(homeRoute());
    } catch {
      ui.toast(t('settings.logoutFailed'), 'error');
    }
  };

  const name = me?.user.name || active.userName;
  const avatar = me?.user.avatar || active.userAvatar;
  const role = me?.user.roles[0]?.name;
  const others = accounts.filter((a) => a.id !== active.id);

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size={null} className="account-card">
          <span className="account-av">
            <Avatar src={avatar} name={name} size={34} />
            {active.needsLogin && <span className="account-warn" />}
          </span>
          <span className="account-text">
            <strong>{name}</strong>
            <span>{role ? `${role} · ${active.siteName}` : active.siteName}</span>
          </span>
          <ChevronsUpDown size={15} className="muted" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="account-menu">
        <div className="account-head">
          <Avatar src={avatar} name={name} size={40} />
          <span className="account-text">
            <strong>{name}</strong>
            <span>{me?.user.email || active.siteUrl.replace(/^https?:\/\//, '')}</span>
          </span>
        </div>
        {me?.user.profile_url && (
          <DropdownMenuItem onSelect={() => void platform().openExternal(me.user.profile_url)}><UserRound /> {t('account.profile')}</DropdownMenuItem>
        )}
        <DropdownMenuItem onSelect={() => void platform().openExternal(active.siteUrl)}><ExternalLink /> {t('account.web')}</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => go({ kind: 'shell', name: 'settings' })}><Settings /> {t('settings.title')}</DropdownMenuItem>
        {(others.length > 0 || !brand.lockSite) && <DropdownMenuSeparator />}
        {others.length > 0 && <DropdownMenuLabel>{t('account.switch')}</DropdownMenuLabel>}
        {others.map((a) => (
          <DropdownMenuItem key={a.id} onSelect={() => void pick(a)}>
            <Avatar src={a.siteIcon} name={a.siteName} size={22} square />
            <span className="account-text">
              <span>{a.siteName}</span>
              <span>{a.userName}</span>
            </span>
            {a.needsLogin && <AlertCircle className="text-warn" aria-label={t('accounts.needsLogin')} />}
          </DropdownMenuItem>
        ))}
        {!brand.lockSite && <DropdownMenuItem onSelect={() => go({ kind: 'add-account' })}><Plus /> {t('accounts.add')}</DropdownMenuItem>}
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => void logout()}><LogOut /> {t('accounts.logout')}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
