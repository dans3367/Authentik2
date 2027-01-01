import { useEffect, useMemo, useRef, useState, type ComponentProps, type Ref, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { format } from "date-fns";
import {
  AlertTriangle,
  CalendarIcon,
  Check,
  CircleCheck,
  Ellipsis,
  Eye,
  Gift,
  ImageOff,
  ImagePlus,
  Loader2,
  Palette,
  Pencil,
  RotateCcw,
  Search,
  Smile,
  Trash2,
  Upload,
  Crop,
} from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { PromotionSelector } from "@/components/PromotionSelector";
import RichTextEditor from "@/components/LazyRichTextEditor";
import { BirthdayOfferField, useBirthdayOffers, type BirthdayOfferControl } from "./BirthdayOfferField";
import { BirthdayCoverEditor } from "./BirthdayCoverEditor";
import type { CoverPlacement } from "@shared/cardCover";
import { CardEmailPreview } from "./CardEmailPreview";
import { AgeDesignLibrary } from "./AgeDesignLibrary";
import { CardArtwork } from "./ThemeCard";
import { ageArtwork } from "@shared/ageCards";
import { type CardEmail, type CardOffer, renderCardOffer, birthdayCopy, birthdaySignature, defaultBirthdayMessage, isCustomBackground, resolveCardBackground } from "@shared/cardEmail";
import { sanitizeHtmlForPreview } from "@/utils/sanitize-html";
import "../pages/cards.css";
import "./card-designer.css";

interface Schedule {
  cardName: string;
  sendDate: string;
  occasionType: string;
  onName: (value: string) => void;
  onDate: (value: string) => void;
  onOccasion: (value: string) => void;
}

interface WorkspaceProps {
  open: boolean;
  hasUnsavedChanges: boolean;
  schedule?: Schedule;
  title: string;
  titleRef: Ref<HTMLInputElement>;
  onTitle: (value: string) => void;
  description?: string;
  onDescription: (value: string) => void;
  editor: ComponentProps<typeof RichTextEditor>;
  emojiCount: number;
  signature: string;
  senderName?: string;
  image: {
    url: string | null;
    position: { x: number; y: number };
    scale: number;
    uploading: boolean;
    error: boolean;
    onError: (error: boolean) => void;
    onUpload: () => void;
    onBrowse: () => void;
    onRemove: () => void;
    onPlacement?: (placement: CoverPlacement) => void;
  };
  background?: {
    presets: readonly { id: string; label: string; style: string }[];
    selected: string;
    onSelect: (id: string) => void;
  };
  birthdayOffer?: BirthdayOfferControl;
  promotions?: { selected: string[]; onChange?: (ids: string[]) => void };
  activation?: { active: boolean; loading?: boolean; onToggle: () => void; holiday?: boolean };
  onMakeActive?: () => void;
  isCurrentlyActive?: boolean;
  resetIncludesImage: boolean;
  onReset: () => void;
  birthday?: boolean;
  ageLibrary?: Omit<ComponentProps<typeof AgeDesignLibrary>, "image" | "disabled">;
  testEmail?: React.ReactNode;
  onClose: () => void;
  onSave: () => void;
}

function ScheduleFields({ schedule, showErrors }: { schedule: Schedule; showErrors: boolean }) {
  const { t } = useTranslation(undefined, { keyPrefix: "ecards.designer" });
  const [calendarOpen, setCalendarOpen] = useState(false);
  const invalidName = showErrors && !schedule.cardName.trim();
  const invalidOccasion = showErrors && !schedule.occasionType.trim();
  const invalidDate = showErrors && !schedule.sendDate;
  const date = schedule.sendDate ? new Date(schedule.sendDate + "T00:00:00") : undefined;
  return (
    <div className="cd-schedule">
      <label>
        {t("cardName")} <span>*</span>
        <Input
          required
          aria-invalid={invalidName}
          value={schedule.cardName}
          placeholder={t("cardNamePlaceholder")}
          onChange={(e) => schedule.onName(e.target.value)}
        />
        {invalidName && <small>{t("cardNameRequired")}</small>}
      </label>
      <label>
        {t("occasionType")} <span>*</span>
        <Input
          required
          aria-invalid={invalidOccasion}
          list="occasion-suggestions"
          value={schedule.occasionType}
          placeholder={t("occasionExample")}
          onChange={(e) => schedule.onOccasion(e.target.value)}
        />
        <datalist id="occasion-suggestions">
          {[
            "Mother's Day",
            "Father's Day",
            "Christmas",
            "Valentine's Day",
            "Easter",
            "New Year",
            "St. Patrick's Day",
            "Independence Day",
            "Thanksgiving",
            "Halloween",
          ].map((day) => (
            <option key={day} value={day} />
          ))}
        </datalist>
        {invalidOccasion && <small>{t("occasionTypeRequired")}</small>}
      </label>
      <div>
        <label htmlFor="card-send-date">
          {t("sendDate")} <span>*</span>
        </label>
        <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
          <PopoverTrigger asChild>
            <Button
              id="card-send-date"
              aria-invalid={invalidDate}
              aria-describedby={invalidDate ? "date-error" : undefined}
              variant="outline"
              className="cd-date"
            >
              <CalendarIcon /> {date ? format(date, "MMMM d") : t("pickADate")}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="z-[20001] w-auto p-0" align="end">
            <Calendar
              selected={date}
              hideYear
              fromYear={new Date().getFullYear()}
              toYear={new Date().getFullYear() + 10}
              onSelect={(day) => {
                if (day) {
                  schedule.onDate(format(day, "yyyy-MM-dd"));
                  setCalendarOpen(false);
                }
              }}
            />
          </PopoverContent>
        </Popover>
        {invalidDate && <small id="date-error">{t("sendDateRequired")}</small>}
      </div>
    </div>
  );
}

function isLightColor(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return 0.299 * r + 0.587 * g + 0.114 * b > 160;
}

function CustomColorSwatch({ selected, onSelect }: { selected: string; onSelect: (value: string) => void }) {
  const { t } = useTranslation(undefined, { keyPrefix: "ecards.designer" });
  const active = isCustomBackground(selected);
  const [lastColor, setLastColor] = useState<string>(active ? selected : "#f4b860");
  const color = active ? selected : lastColor;
  return (
    <label
      className="cd-custom-color"
      title={t("customColor")}
      data-active={active}
      style={active ? { background: color } : undefined}
    >
      <input
        type="color"
        aria-label={t("customColor")}
        value={color}
        onChange={(event) => {
          const value = event.target.value.toLowerCase();
          setLastColor(value);
          onSelect(value);
        }}
      />
      {active ? (
        <Check size={16} strokeWidth={3} color={isLightColor(color) ? "black" : "white"} />
      ) : (
        <Palette size={14} strokeWidth={2.5} color="white" />
      )}
    </label>
  );
}

function ImageControls({ image, onAdjust }: Pick<WorkspaceProps, "image"> & { onAdjust: () => void }) {
  const { t } = useTranslation(undefined, { keyPrefix: "ecards.designer" });
  return (
    <div className="cd-image-tools">
      {image.url && image.onPlacement && !image.uploading && !image.error ? (
        <button className="cd-thumbnail" type="button" onClick={onAdjust} title={t("adjustImage")} aria-label={t("adjustImage")}>
          <img alt="" src={image.url} />
          <Crop />
        </button>
      ) : (
        <div className="cd-thumbnail">
          {image.uploading ? (
            <Loader2 className="animate-spin" />
          ) : image.url && !image.error ? (
            <img alt="" src={image.url} />
          ) : (
            <ImagePlus />
          )}
        </div>
      )}
      <Button variant="outline" disabled={image.uploading} onClick={image.onUpload}>
        <Upload /> {image.uploading ? t("uploading") : t("upload")}
      </Button>
      <Button variant="outline" disabled={image.uploading} onClick={image.onBrowse} title={t("browseStock")}>
        <Search /> {t("browseStock")}
      </Button>
      {image.url && (image.onPlacement ? (
        <Button variant="ghost" size="icon" aria-label={t("removeImage")} title={t("removeImage")}
          disabled={image.uploading} onClick={image.onRemove}>
          <Trash2 />
        </Button>
      ) : (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label={t("imageOptions")} disabled={image.uploading}>
              <Ellipsis />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem className="text-red-600" onSelect={image.onRemove}>
              <Trash2 className="mr-2 size-4" />
              {t("removeImage")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ))}
    </div>
  );
}

function CardPreview({
  ageLibrary,
  coverButton,
  title,
  description,
  image,
  editor,
  background,
  signature,
  senderName,
  birthday,
  testEmail,
  birthdayOffer,
  offer,
}: WorkspaceProps & { offer?: CardOffer; coverButton: RefObject<HTMLButtonElement | null> }) {
  const { t } = useTranslation();
  const copy = birthday
    ? birthdayCopy(title || "Happy Birthday, {{first_name}}!", editor.value || defaultBirthdayMessage)
    : { title, message: editor.value };
  const html = useMemo(() => sanitizeHtmlForPreview(copy.message), [copy.message]);
  const recipientName = [editor.customerInfo?.firstName, editor.customerInfo?.lastName].filter(Boolean).join(" ") || "Alex Morgan";
  const signOff = birthday ? birthdaySignature(signature, editor.businessName || senderName) : signature;
  const frame = background && resolveCardBackground(background.presets, background.selected);
  const greeting =
    (birthday ? copy.title.replace(/\{\{first_name\}\}/gi, () => editor.customerInfo?.firstName || "Alex") : title) ||
    editor.defaultTitle ||
    (birthday ? t("cards.ui.greeting") : t("ecards.designer.greetingPrompt"));
  const separate = birthdayOffer?.splitPromotionalEmail;
  const card: CardEmail = {
    birthday,
    title: copy.title || greeting,
    firstName: editor.customerInfo?.firstName,
    lastName: editor.customerInfo?.lastName,
    message: copy.message || t("ecards.designer.messagePrompt"),
    imageUrl: image.url?.startsWith("/") && !image.url.startsWith("//")
      ? window.location.origin + image.url
      : image.url,
    backgroundGradient: background?.selected,
    signature: signOff,
    recipientName,
    senderName,
    brandName: editor.businessName || senderName,
    email: "alex@example.com",
    offer: separate ? undefined : offer,
  };
  const offerHtml = offer && renderCardOffer(offer, card, separate ? "separate" : "attached");
  const offerRef = useRef<HTMLDivElement>(null);
  const offerId = birthdayOffer?.promotionId;
  const previous = useRef({ offerId, separate });
  useEffect(() => {
    if (previous.current.offerId !== offerId || previous.current.separate !== separate) {
      offerRef.current?.scrollIntoView({ block: "nearest" });
      previous.current = { offerId, separate };
    }
  }, [offerId, separate]);
  const offerPreview = offerHtml && (
    <div className="cd-offer-preview" ref={offerRef} inert dangerouslySetInnerHTML={{ __html: offerHtml }} />
  );
  return (
    <section className="cd-preview" aria-label={t("ecards.designer.livePreview")}>
      <div className="cd-preview-bar">
        <span>
          <span className="cd-live-dot" />
          {t("ecards.designer.livePreview")}
        </span>
        <CardEmailPreview card={card} placement={image.onPlacement ? image : undefined} separateOffer={separate ? offerHtml : undefined}>
          {testEmail}
        </CardEmailPreview>
      </div>
      <div className="cd-preview-scroll">
        <div className="cd-stage" data-birthday={birthday}>
          <div className="cd-frame" data-framed={!!frame} style={{ background: frame }}>
            <div className="cd-paper">
              {ageLibrary?.defaultChoice?.selected ? (
                image.url && <CardArtwork src={image.url} placement={image} />
              ) : image.url && image.onPlacement && !image.error && !image.uploading ? (
                <BirthdayCoverEditor key={image.url} src={image.url} buttonRef={coverButton}
                  placement={{ position: image.position, scale: image.scale }}
                  onChange={image.onPlacement} onError={() => image.onError(true)} />
              ) : (
                <div className="cd-cover">
                  {image.uploading ? (
                    <span role="status">
                      <Loader2 className="animate-spin" />
                      {t("ecards.designer.uploading")}
                    </span>
                  ) : image.url && image.error ? (
                    <span>
                      <ImageOff />
                      {t("ecards.designer.imageLoadFailed")}
                      <button onClick={() => image.onError(false)}>{t("ecards.designer.retry")}</button>
                    </span>
                  ) : image.url ? (
                    <img
                      src={image.url}
                      alt={t("ecards.designer.cover")}
                      onError={() => image.onError(true)}
                      style={{
                        transform: `translate(${image.position.x}px, ${image.position.y}px) scale(${image.scale})`,
                      }}
                    />
                  ) : (
                    <button onClick={image.onUpload}>
                      <ImagePlus />
                      {t("ecards.designer.addImage")}
                    </button>
                  )}
                </div>
              )}
              <div className="cd-copy">
                <h3>{greeting}</h3>
                {description && <p>{description}</p>}
                {html && html !== "<p></p>" ? (
                  <div className="cd-message" inert dangerouslySetInnerHTML={{ __html: html }} />
                ) : (
                  <p className="cd-placeholder">{t("ecards.designer.messagePrompt")}</p>
                )}
                {(signOff || senderName) && <div className="cd-signature">{signOff || senderName}</div>}
              </div>
              {!separate && offerPreview}
            </div>
          </div>
          {separate && offerPreview && (
            <div className="cd-follow-up">
              <strong>{t("ecards.designer.followUpOffer")}</strong>
              {offerPreview}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export function CardDesignerWorkspace(props: WorkspaceProps) {
  const { t } = useTranslation(undefined, { keyPrefix: "ecards.designer" });
  const [confirming, setConfirming] = useState(false);
  const requestClose = () => (props.hasUnsavedChanges ? setConfirming(true) : props.onClose());

  return (
    <Dialog
      open={props.open}
      onOpenChange={(open) => {
        if (!open) requestClose();
      }}
    >
      <DialogContent
        className="gc-dialog cd-workspace"
        dir="ltr"
        onEscapeKeyDown={(event) => {
          if (event.target instanceof Element && event.target.closest('.cd-placement[data-editing="true"]')) {
            event.preventDefault();
          }
        }}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          if (event.currentTarget instanceof HTMLElement) event.currentTarget.focus();
        }}
      >
        <CardDesignerContent {...props} onClose={requestClose} />
        <Dialog open={confirming} onOpenChange={setConfirming}>
          <DialogContent role="alertdialog" className="gc-dialog max-w-md gap-3">
            <DialogTitle className="pr-7">{t("unsavedChanges")}</DialogTitle>
            <DialogDescription>{t("unsavedChangesDescription")}</DialogDescription>
            <div className="mt-2 flex flex-wrap justify-end gap-2">
              <Button variant="outline" onClick={() => setConfirming(false)}>
                {t("keepEditing")}
              </Button>
              <Button
                variant="destructive"
                onClick={() => {
                  setConfirming(false);
                  props.onClose();
                }}
              >
                {t("discard")}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </DialogContent>
    </Dialog>
  );
}

function CardDesignerContent(props: WorkspaceProps) {
  const { t } = useTranslation(undefined, { keyPrefix: "ecards.designer" });
  const { image, background, promotions, activation, emojiCount } = props;
  const usingDefault = props.ageLibrary?.defaultChoice?.selected;
  const previewArt = ageArtwork(props.ageLibrary?.group, image.url, background?.selected, props.ageLibrary?.colorPreview);
  const { t: translate } = useTranslation();
  const library = useBirthdayOffers(props.birthdayOffer);
  const [mobilePreview, setMobilePreview] = useState(false);
  const [tab, setTab] = useState("design");
  const [showErrors, setShowErrors] = useState(false);
  const fields = useRef<HTMLElement>(null);
  const coverButton = useRef<HTMLButtonElement>(null);
  const save = () => {
    const { schedule } = props;
    if (schedule && (!schedule.cardName.trim() || !schedule.occasionType.trim() || !schedule.sendDate)) {
      setShowErrors(true);
      setTab("design");
      setMobilePreview(false);
      requestAnimationFrame(() => fields.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    props.onSave();
  };
  return (
    <>
      <Tabs value={tab} onValueChange={setTab} className="cd-tabs">
        <header className="cd-header">
          <svg
            className="cd-mark"
            aria-hidden="true"
            viewBox="0 0 56 48"
            fill="none"
            stroke="#17151f"
            strokeWidth="1.9"
            strokeLinejoin="round"
            strokeLinecap="round"
          >
            <g transform="rotate(-10 27 25)">
              <rect x="7" y="11" width="39" height="29" rx="5" fill="#c7aeff" />
              <path d="m9 38 16-14q2-2 4 0l15 14" fill="#e0cfff" />
              <path d="m8 14 16 13q3 2 5 0l16-13" fill="#eee3ff" />
              <path d="M27 32c-17-10-4-16 0-10 4-6 17 0 0 10Z" fill="#ff91b1" />
            </g>
            <path d="m46 2 2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" fill="#ffdf64" />
            <path d="M3 9 1 6m8 1V3m39 31 4 1m-6 4 2 3" />
          </svg>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription className="sr-only">{t("description")}</DialogDescription>
          {promotions && (
            <TabsList>
              <TabsTrigger value="design">
                <Palette />
                {t("design")}
              </TabsTrigger>
              <TabsTrigger value="promotions">
                <Gift />
                {t("promotions")}
                {promotions.selected.length > 0 && ` (${promotions.selected.length})`}
              </TabsTrigger>
            </TabsList>
          )}
          {tab === "design" && (
            <Button
              className="cd-mobile"
              variant="outline"
              size="icon"
              aria-label={mobilePreview ? t("design") : t("livePreview")}
              onClick={() => setMobilePreview(!mobilePreview)}
            >
              {mobilePreview ? <Pencil /> : <Eye />}
            </Button>
          )}
        </header>
        <TabsContent
          value="design"
          forceMount
          aria-label={t("design")}
          className="cd-design"
          data-preview={mobilePreview}
        >
          <section ref={fields} className="cd-fields" aria-label={t("design")}>
            {props.ageLibrary && (
              <AgeDesignLibrary {...props.ageLibrary} image={usingDefault ? null : image.url} disabled={image.uploading} />
            )}
            {!usingDefault && (
              <>
                {props.schedule && <ScheduleFields schedule={props.schedule} showErrors={showErrors} />}
                <div>
                  <div className="cd-row">
                    <label htmlFor="card-greeting">{t("greeting")}</label>
                    <button className="cd-reset" onClick={props.onReset}>
                      <RotateCcw size={14} />
                      {props.resetIncludesImage ? t("resetCard") : t("resetText")}
                    </button>
                  </div>
                  <Input
                    id="card-greeting"
                    ref={props.titleRef}
                    value={props.title}
                    onChange={(e) => props.onTitle(e.target.value)}
                    placeholder={t("addGreeting")}
                  />
                </div>
                {props.description !== undefined && (
                  <Input
                    aria-label={t("addDescription")}
                    placeholder={t("addDescription")}
                    value={props.description}
                    onChange={(e) => props.onDescription(e.target.value)}
                  />
                )}
                <div>
                  <div className="cd-row">
                    <span>{t("message")}</span>
                    {emojiCount > 0 && (
                      <small title={t("emojisDetected", { count: emojiCount })}>
                        <Smile size={15} />
                        {emojiCount}
                      </small>
                    )}
                  </div>
                  <div className="cd-editor">
                    <RichTextEditor {...props.editor} ariaLabel={t("message")} placeholder={t("writeMessage")} />
                  </div>
                  {emojiCount > 1 && (
                    <p role="status" className="cd-warning">
                      <AlertTriangle size={15} />
                      {t("emojiWarning")}
                    </p>
                  )}
                </div>
                {props.birthdayOffer && <BirthdayOfferField control={props.birthdayOffer} library={library} />}
                <div>
                  <div className="cd-row">{t("cover")}</div>
                  <ImageControls image={image} onAdjust={() => {
                    setMobilePreview(true);
                    requestAnimationFrame(() => {
                      coverButton.current?.click();
                      coverButton.current?.focus();
                      coverButton.current?.scrollIntoView({ block: "nearest" });
                    });
                  }} />
                </div>
                {background && (
                  <div className="cd-background" role="group" aria-label={t("background")}>
                    <span>{t("background")}</span>
                    <div>
                      {background.presets.map((preset) => (
                        <button
                          key={preset.id}
                          aria-label={preset.label}
                          title={preset.label}
                          aria-pressed={background.selected === preset.id}
                          style={{ background: preset.style }}
                          onClick={() => background.onSelect(preset.id)}
                        >
                          {background.selected === preset.id && (
                            <Check size={16} strokeWidth={3} color={["white", "blush"].includes(preset.id) ? "black" : "white"} />
                          )}
                        </button>
                      ))}
                      <CustomColorSwatch selected={background.selected} onSelect={background.onSelect} />
                    </div>
                  </div>
                )}
              </>
            )}
          </section>
          <CardPreview {...props} coverButton={coverButton} offer={library.offer}
            image={previewArt ? { ...image, url: previewArt.image } : image}
            background={previewArt && background ? { ...background, selected: previewArt.background } : background} />
        </TabsContent>
        {promotions && (
          <TabsContent value="promotions" className="cd-promotions">
            <Gift size={28} />
            <h3>{t("promotionsTabTitle")}</h3>
            <p>{t("promotionHelp")}</p>
            {promotions.onChange ? (
              <PromotionSelector
                selectedPromotions={promotions.selected}
                onPromotionsChange={promotions.onChange}
              />
            ) : (
              t("promotionNotAvailable")
            )}
          </TabsContent>
        )}
      </Tabs>
      <footer className="cd-footer">
        {activation && (
          <label>
            <Switch
              checked={activation.active}
              onCheckedChange={activation.onToggle}
              disabled={activation.loading}
            />
            {activation.loading ? t("updating") : activation.holiday ? t("enableHolidayCard") : t("active")}
          </label>
        )}
        {props.onMakeActive &&
          (props.isCurrentlyActive ? (
            <span className="cd-active">
              <CircleCheck size={17} />
              {t("active")}
            </span>
          ) : (
            <Button variant="outline" disabled={image.uploading} onClick={props.onMakeActive}>
              {t("makeActive")}
            </Button>
          ))}
        <div>
          <Button variant="ghost" onClick={props.onClose}>
            {t("cancel")}
          </Button>
          <Button className="cd-save" onClick={save} disabled={image.uploading}>
            <Check />
            <span className="cd-full">{t("save")}</span>
            <span className="cd-short">{translate("common.save")}</span>
          </Button>
        </div>
      </footer>
    </>
  );
}
