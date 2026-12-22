import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Columns2, RectangleHorizontal } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { formPromptLimit, type FormDraft } from '@shared/aiForm';

interface RowPromptProps {
  prompt: string;
  fields?: FormDraft['fields'];
  disabled: boolean;
  onChange: (value: string) => void;
}

export function RowPrompt({ prompt, fields, disabled, onChange }: RowPromptProps) {
  const { t } = useTranslation();
  const list = useId();
  const [mode, setMode] = useState<'full' | 'pair'>();
  const [first, setFirst] = useState('');
  const [second, setSecond] = useState('');
  const left = first.trim();
  const right = second.trim();
  const instruction = mode === 'pair'
    ? t('formBuilder.ai.pairRequest', { left, right })
    : t('formBuilder.ai.fullRequest', { field: left });
  const next = [prompt.trimEnd(), instruction].filter(Boolean).join('\n');
  const tooLong = next.length > formPromptLimit;
  const canAdd = !disabled && !tooLong && left && (mode === 'full' || (right && left !== right));

  return (
    <div className="fw-row-prompt">
      {([['full', RectangleHorizontal], ['pair', Columns2]] as const).map(([kind, Icon]) => (
        <Popover key={kind} open={mode === kind} onOpenChange={open => {
          setMode(open ? kind : undefined);
          setFirst('');
          setSecond('');
        }}>
          <PopoverTrigger asChild>
            <button type="button" disabled={disabled}>
              <Icon size={16} /> {t(`formBuilder.ai.${kind}`)}
            </button>
          </PopoverTrigger>
          <PopoverContent className="rounded-2xl" align="start" collisionPadding={12}>
            <form className="space-y-3" onSubmit={event => {
              event.preventDefault();
              event.stopPropagation();
              if (!canAdd) return;
              onChange(next);
              setMode(undefined);
            }}>
              <label className="block text-sm font-semibold">
                {t(kind === 'full' ? 'formBuilder.ai.field' : 'formBuilder.ai.left')}
                <Input list={list} value={first} onChange={event => setFirst(event.target.value)}
                  maxLength={200} className="mt-1" placeholder={t('formBuilder.ai.firstExample')} />
              </label>
              {kind === 'pair' && (
                <label className="block text-sm font-semibold">
                  {t('formBuilder.ai.right')}
                  <Input list={list} value={second} onChange={event => setSecond(event.target.value)}
                    maxLength={200} className="mt-1" placeholder={t('formBuilder.ai.secondExample')} />
                </label>
              )}
              <datalist id={list}>
                {fields?.filter(field => field.type !== 'label').map((field, index) =>
                  <option key={index} value={field.label} />
                )}
              </datalist>
              {tooLong && <p role="alert" className="text-sm">{t('formBuilder.ai.tooLong')}</p>}
              <Button type="submit" className="w-full" disabled={!canAdd}>{t('formBuilder.ai.insert')}</Button>
            </form>
          </PopoverContent>
        </Popover>
      ))}
    </div>
  );
}
