import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown, Columns2, Layers, Plus, RectangleHorizontal, Rows2 } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { formPromptLimit, type FormDraft } from '@shared/aiForm';
import { paletteItems } from './component-palette';
import { iconMap } from './draggable-component';

// The AI writes the form's text and fields, but can't supply pictures.
const promptFields = paletteItems.filter(item => item.type !== 'image');

const rowActions = [['full', RectangleHorizontal], ['pair', Columns2]] as const;
const stepActions = [['ownStep', Layers], ['sameStep', Rows2]] as const;
type Action = (typeof rowActions | typeof stepActions)[number][0];

interface RowPromptProps {
  wizard: boolean;
  prompt: string;
  fields?: FormDraft['fields'];
  disabled: boolean;
  onChange: (value: string) => void;
}

export function RowPrompt({ prompt, fields, disabled, onChange, wizard }: RowPromptProps) {
  const { t } = useTranslation();
  const list = useId();
  const [mode, setMode] = useState<Action>();
  const actions = wizard ? [...stepActions, ...rowActions] : rowActions;
  const [first, setFirst] = useState('');
  const [second, setSecond] = useState('');
  const [showFields, setShowFields] = useState(false);
  const fieldList = useId();
  const left = first.trim();
  const right = second.trim();
  const twoFields = mode === 'pair' || mode === 'sameStep';
  const instruction = mode ? t(`formBuilder.ai.${mode}Request`, { field: left, left, right }) : '';
  const append = (text: string) => [prompt.trimEnd(), text].filter(Boolean).join('\n');
  const next = append(instruction);
  const tooLong = next.length > formPromptLimit;
  const fieldRequests = promptFields.map(item => {
    const value = append(t(`formBuilder.ai.fieldRequest.${item.type}`));
    return { ...item, value, tooLong: value.length > formPromptLimit };
  });
  const canAdd = !disabled && !tooLong && left && (!twoFields || (right && left !== right));

  return (
    <div className="fw-row-prompt">
      {actions.map(([kind, Icon]) => (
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
                {t(kind === 'pair' ? 'formBuilder.ai.left' : kind === 'sameStep' ? 'formBuilder.ai.firstField' : 'formBuilder.ai.field')}
                <Input list={list} value={first} onChange={event => setFirst(event.target.value)}
                  maxLength={200} className="mt-1" placeholder={t('formBuilder.ai.firstExample')} />
              </label>
              {twoFields && (
                <label className="block text-sm font-semibold">
                  {t(kind === 'pair' ? 'formBuilder.ai.right' : 'formBuilder.ai.secondField')}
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
      <button type="button" disabled={disabled} aria-expanded={showFields} aria-controls={fieldList}
        onClick={() => setShowFields(!showFields)}>
        <Plus size={16} /> {t('formBuilder.canvas.addField')} <ChevronDown size={14} />
      </button>
      {/* Stays open, above the prompt, so several fields can be added in a row. */}
      <div id={fieldList} className="fw-prompt-fields" role="group"
        aria-label={t('formBuilder.canvas.addField')} hidden={!showFields}>
        {fieldRequests.map(({ type, label, description, color, value, tooLong }) => {
          const Icon = iconMap[type];
          return (
            <button key={type} type="button" disabled={disabled || tooLong}
              title={t(`formBuilder.palette.${type}.description`, description)} onClick={() => onChange(value)}>
              <span className="fw-icon" style={{ background: color }}><Icon size={13} /></span>
              {t(`formBuilder.palette.${type}.label`, label)}
            </button>
          );
        })}
        {fieldRequests.some(field => field.tooLong) && <p role="alert">{t('formBuilder.ai.tooLong')}</p>}
      </div>
    </div>
  );
}
