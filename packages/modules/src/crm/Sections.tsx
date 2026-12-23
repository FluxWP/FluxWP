// Blocks other packages add to the person card (FlxContact.sections).
import { Button, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fluxwp/ui/reui';
import type { FlxCrmPersonSectionFragment, FlxPersonBlockKind, FlxPersonPlacement } from '@fluxwp/graphql/types';
import { Note, Section as Panel } from '../parts';
import { ItemList } from './ui';

type Section = FlxCrmPersonSectionFragment;
type Block = Section['blocks'][number];

export function PersonSections({ sections, placement }: { sections: ReadonlyArray<Section>; placement: FlxPersonPlacement }) {
  const list = sections.filter((s) => s.placement === placement);
  if (!list.length) return null;
  if (placement === 'ACTIONS') {
    return (
      <>
        {list.flatMap((s) =>
          s.blocks.flatMap((b, bi) =>
            b.items
              .filter((it) => it.url)
              .map((it, i) => (
                <Button asChild variant={it.primary ? 'default' : 'outline'} key={s.id + bi + i}>
                  <a href={it.url}>{it.label || it.value}</a>
                </Button>
              )),
          ),
        )}
      </>
    );
  }
  return (
    <>
      {list.map((s) =>
        // A package that sends its own card markup (one HTML block, no title) is shown as is.
        !s.title && s.blocks.length > 0 && s.blocks.every((b) => b.kind === 'HTML') ? (
          s.blocks.map((b, i) => <BlockView key={s.id + i} block={b} />)
        ) : (
          <Panel key={s.id} title={s.title || undefined}>
            {s.blocks.map((b, i) => (
              <BlockView key={i} block={b} />
            ))}
          </Panel>
        ),
      )}
    </>
  );
}

function BlockView({ block }: { block: Block }) {
  const kind = block.kind as FlxPersonBlockKind;
  if (kind === 'HTML') return <div className="flxcrm-html" dangerouslySetInnerHTML={{ __html: block.text }} />;
  if (kind === 'NOTE') return <Note kind="warn">{block.text}</Note>;
  if (kind === 'STATS') {
    return (
      <div className="flxcrm-nums">
        {block.items.map((it, i) => (
          <div key={i}>
            <strong>{it.value}</strong>
            <small>{it.label}</small>
            {it.meta ? <small>{it.meta}</small> : null}
          </div>
        ))}
      </div>
    );
  }
  if (kind === 'TABLE') {
    return (
      <Table>
        {block.columns.length > 0 && (
          <TableHeader>
            <TableRow>
              {block.columns.map((c) => (
                <TableHead key={c}>{c}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
        )}
        <TableBody>
          {block.rows.map((r, i) => (
            <TableRow key={i}>
              {r.cells.map((c, j) => (
                <TableCell key={j}>{j === 0 && r.url ? <a href={r.url}>{c}</a> : c}</TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    );
  }
  if (kind === 'ACTIONS') {
    return (
      <div className="flxpt-row">
        {block.items.map((it, i) =>
          it.url ? (
            <Button asChild variant={it.primary ? 'default' : 'outline'} key={i}>
              <a href={it.url}>{it.label || it.value}</a>
            </Button>
          ) : (
            <span key={i}>{it.label}</span>
          ),
        )}
      </div>
    );
  }
  const links = kind === 'LINKS';
  return <ItemList items={block.items.map((it, i) => ({ key: i, href: it.url, title: it.label || (links ? it.value : ''), sub: it.meta, side: !links && it.value ? <strong>{it.value}</strong> : undefined }))} />;
}
