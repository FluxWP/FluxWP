// Action buttons of a manifest screen. The first ones stay in sight, the rest go into one menu.
import { MoreHorizontal } from 'lucide-react';
import { Icon } from '@fluxwp/ui';
import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@fluxwp/ui/reui';

export interface ActionItem {
  id: string;
  label: string;
  icon?: string;
  tone?: string;
}

export function ActionButton({ action, primary, disabled, onRun }: { action: ActionItem; primary?: boolean; disabled?: boolean; onRun: (id: string) => void }) {
  return (
    <Button type="button" variant={action.tone === 'danger' ? 'destructive' : primary ? 'default' : 'outline'} disabled={disabled} onClick={() => onRun(action.id)}>
      {action.icon && <Icon name={action.icon} size={15} />} {action.label}
    </Button>
  );
}

export function ActionItems({ actions, onRun }: { actions: ActionItem[]; onRun: (id: string) => void }) {
  return actions.map((a) => (
    <DropdownMenuItem key={a.id} variant={a.tone === 'danger' ? 'destructive' : 'default'} onSelect={() => onRun(a.id)}>
      {a.icon && <Icon name={a.icon} size={15} />} {a.label}
    </DropdownMenuItem>
  ));
}

export function HeadActions({ actions, running, shown = actions.length, more, onRun }: {
  actions: ActionItem[];
  running?: string | null;
  /** How many stay as buttons. */
  shown?: number;
  /** Name of the menu button. */
  more?: string;
  onRun: (id: string) => void;
}) {
  const rest = actions.slice(shown);
  if (!actions.length) return null;
  return (
    <div className="fx-row">
      {actions.slice(0, shown).map((a) => <ActionButton key={a.id} action={a} disabled={running === a.id} onRun={onRun} />)}
      {rest.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="outline" size="icon" aria-label={more}><MoreHorizontal aria-hidden="true" /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end"><ActionItems actions={rest} onRun={onRun} /></DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}
