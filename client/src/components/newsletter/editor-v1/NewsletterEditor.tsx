import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import {
  DndContext, DragOverlay, PointerSensor, KeyboardSensor, useDraggable, useDroppable,
  useSensor, useSensors, closestCenter, pointerWithin, type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Columns2, Columns3, GripVertical, Heading, Image, LetterText, Minus, MousePointerClick, MoveVertical,
  ShoppingBag, Sparkles, Monitor, Smartphone, Undo2, Redo2, LayoutGrid, SlidersHorizontal,
  TicketPercent, Share2, SquareDashed, ArrowUp, Loader2, PanelsTopLeft, X,
} from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { productStyle } from "@shared/promotionProducts";
import { draftSchema } from "@shared/newsletterV2";
import { newsletterLayouts } from "@shared/newsletterLayouts";
import {
  blockLabel, blockTypes, designKeys, designSlot, documentSchema, photoCreditSchema, insertBlock, updateBlock, moveBlock, removeBlock,
  type NewsletterV1, type GridProduct, type Props, type BlockType,
} from "@shared/newsletterV1";
import { profileLinks, socialIcon, type ProfileLinks } from "@shared/socialLinks";
import { v3DraftSchema } from "@shared/newsletterV3";
import { Design, DesignProperties, importedColors, type DesignSelection } from "./Design";
import { editPart, placeInDesign, placement, pointPlacement, type Placement } from "./designLayout";
import { NewsletterImagePicker, type NewsletterImage } from "../NewsletterImagePicker";
import { AiPromo } from "./AiPromo";
import { InlineBlock } from "./InlineBlock";
import { Inspector } from "./Inspector";
import type { DefaultThemeProps } from "../editor-v2/ThemePicker";
import { promotionRoute } from "@shared/promotionRevision";
import { restorePromotionHtml } from "./promotionHtml";
import { preparePromotionRevision } from "./promotionRevision";
import { productDocument, Templates, templateStarter } from "./Templates";
import "./editor.css";

const icons = { Design: PanelsTopLeft, Heading, Text: LetterText, Button: MousePointerClick, Image, AiPromo: Sparkles, Columns: Columns2, Product: ShoppingBag, ProductGrid: Columns3, Offer: TicketPercent, SocialLinks: Share2, Divider: Minus, Spacer: MoveVertical };

function Tile({ type, add }: { type: BlockType; add: () => void }) {
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({ id: "new-" + type, data: { type } });
  const Icon = icons[type];
  return <button ref={setNodeRef} {...listeners} {...attributes} onClick={add} aria-label={type === "Offer" ? "Insert Offer block" : "Add " + blockLabel(type)} data-type={type}
    className="ev-tile" style={{ opacity: isDragging ? 0.4 : 1 }}>
    <Icon size={20} />{blockLabel(type)}
    {type === "SocialLinks" && <span>{(["instagram", "facebook", "linkedin"] as const).map(platform =>
      <img key={platform} src={socialIcon(platform)} width={18} height={18} draggable={false} alt="" />)}</span>}
    {type === "ProductGrid" && <span>3 across</span>}
  </button>;
}

function SortableBlock({ id, type, selected, select, children }: {
  id: string; type: BlockType; selected: boolean; select: () => void; children: ReactNode;
}) {
  const { setNodeRef, setActivatorNodeRef, attributes, listeners, transform, transition, isDragging, isOver } = useSortable({ id });
  return <div ref={setNodeRef} className="ev-block" data-block={type} data-selected={selected} data-over={isOver}
    onClick={select} onFocus={select} style={{ transform: CSS.Transform.toString(type === "Design" && isOver ? null : transform), transition, opacity: isDragging ? 0.35 : 1 }}>
    <button ref={setActivatorNodeRef} className="ev-grip" {...attributes} {...listeners} title={"Drag " + blockLabel(type)}
      aria-label={"Drag " + blockLabel(type)}><GripVertical size={16} /></button>
    {children}
  </div>;
}

function NestedBlock({ id, type, selected, select, children }: {
  id: string; type: BlockType; selected: boolean; select: () => void; children: ReactNode;
}) {
  const { setNodeRef, setActivatorNodeRef, attributes, listeners, isDragging } = useDraggable({ id });
  return <div ref={setNodeRef} className="ev-block" data-block={type} data-selected={selected}
    onClick={select} onFocus={select} style={{ opacity: isDragging ? 0.35 : 1 }}>
    <button ref={setActivatorNodeRef} className="ev-grip" {...attributes} {...listeners}
      aria-label={"Drag " + blockLabel(type)}><GripVertical size={16} /></button>
    {children}
  </div>;
}

function Paper({ children, order, mobile }: { children: ReactNode; order: string[]; mobile: boolean }) {
  const { setNodeRef, isOver } = useDroppable({ id: "paper" });
  return <div ref={setNodeRef} className="ev-paper" data-mobile={mobile} data-over={isOver}>
    <SortableContext items={order} strategy={verticalListSortingStrategy}>{children}</SortableContext>
    {!order.length && <div className="ev-empty"><SquareDashed size={28} /><strong>Drop a block here</strong>
      <span>Or describe your email to AI.</span></div>}
  </div>;
}

interface EditorProps extends DefaultThemeProps {
  promotion?: boolean;
  htmlManual?: boolean;
  shopId?: string;
  document: NewsletterV1;
  onChange: (value: NewsletterV1) => void;
  title: string;
  subject: string;
  socialProfile?: ProfileLinks | null;
  publisher?: string;
  titleError: boolean;
  onTitle: (title: string) => void;
  onSubject: (subject: string) => void;
}

export default function NewsletterEditor({ socialProfile, promotion, htmlManual, shopId, document: doc, onChange, title, subject, publisher, titleError, onTitle, onSubject, defaultTheme, onDefaultTheme }: EditorProps) {
  const nameLabel = promotion ? "Promotional email name" : "Newsletter name";
  const [selected, select] = useState(doc.order.find(key => doc.elements[key].type === "Design") ?? doc.order[1] ?? doc.order[0]);
  const [designTarget, setDesignTarget] = useState<{ key: string; selection: DesignSelection }>();
  const [panel, setPanel] = useState<"blocks" | "styles" | null>(null);
  const [mobile, setMobile] = useState(false);
  const [templates, setTemplates] = useState(false);
  const [dragging, setDragging] = useState<BlockType | null>(null);
  const [frames, setFrames] = useState<Record<string, HTMLElement | null>>({});
  const addedProduct = useRef<string | undefined>(undefined);
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const [line, setLine] = useState<{ key: string; left: number; width: number; top: number }>();
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const canGeneratePromo = promotion && !htmlManual;
  const [promoKey, setPromoKey] = useState<string>();
  const [imageTarget, setImageTarget] = useState<{
    key: string; card?: number; src?: string; replace?: (image: NewsletterImage) => void;
  }>();
  const properties = useRef<HTMLElement>(null);
  useLayoutEffect(() => { properties.current?.scrollTo(0, 0); }, [selected, designTarget]);
  const [activeCard, setActiveCard] = useState({ key: "", index: 0 });
  const cardIndex = activeCard.key === selected ? activeCard.index : 0;
  const current = useRef(doc);
  current.current = doc;
  const past = useRef<NewsletterV1[]>([]);
  const future = useRef<NewsletterV1[]>([]);
  const lastEdit = useRef({ key: "", time: 0 });
  const { toast } = useToast();
  const starter = templateStarter(doc);
  const block = doc.elements[selected];
  const index = doc.order.indexOf(selected);
  const count = Object.keys(doc.elements).length;
  const owner = index < 0 ? doc.order.find(key => designKeys(doc.elements[key].props.html).includes(selected)) : undefined;
  const slot = owner ? frames[owner]?.querySelector<HTMLElement>(`[data-v1-block="${selected}"]`) : undefined;
  // An imported design reloads its iframe after insertion. Wait for the new
  // slot so a product added below the fold is visible and ready for typing.
  useLayoutEffect(() => {
    if (!slot || !selected || addedProduct.current !== selected) return;
    const frame = requestAnimationFrame(() => {
      const name = document.querySelector<HTMLElement>('.ev-embedded [data-selected="true"] [aria-label="Product name"]');
      name?.scrollIntoView({ block: "center" });
      name?.focus({ preventScroll: true });
      addedProduct.current = undefined;
    });
    return () => cancelAnimationFrame(frame);
  }, [selected, slot]);
  const target = designTarget && designTarget.key === selected ? designTarget.selection : undefined;
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  function publish(next: NewsletterV1, key: string) {
    current.current = next;
    onChange(next);
    select(next.elements[key] ? key : next.order[0]);
  }

  function commit(next: NewsletterV1, key = selected, group = "") {
    if (next === current.current) return;
    if (Object.keys(next.elements).length > 100) {
      toast({ title: "An email can have up to 100 blocks." });
      return;
    }
    if (next.order.some(k => (next.elements[k].props.html?.length ?? 0) > 64_000)) {
      toast({ title: "This design is too large. Shorten it before adding more content." });
      return;
    }
    // Keep adjacent keystrokes together, while layout edits are individually undoable.
    const now = Date.now();
    if (!group || group !== lastEdit.current.key || now - lastEdit.current.time > 700) {
      past.current = [...past.current.slice(-49), current.current];
    }
    lastEdit.current = { key: group, time: now };
    future.current = [];
    publish(next, key);
  }

  function history(redo = false) {
    const next = (redo ? future : past).current.pop();
    if (!next) return;
    (redo ? past : future).current.push(doc);
    lastEdit.current.key = "";
    publish(next, selected);
  }

  function change(key: string, values: Props) {
    let group = key + Object.keys(values)[0];
    const previous = current.current.elements[key]?.props.socialLinks;
    const links = values.socialLinks;
    if (previous && links) {
      // Only group typing in the same URL. Adds, moves and removals each get an undo step.
      const sameOrder = previous.length === links.length && links.every((link, i) => link.platform === previous[i].platform);
      const edited = sameOrder && links.find((link, i) => link.href !== previous[i].href);
      group = edited ? group + edited.platform : "";
    }
    if ("offer" in values || "offerStyle" in values) group = "";
    commit(updateBlock(current.current, key, values), key, group);
  }

  function add(type: BlockType, at = index < 0 ? doc.order.length : index + 1, values?: Props,
      inside?: { parent: string; position: Placement }) {
    if (type === "Product" && !values) {
      const parent = inside?.parent ?? (block?.type === "Design" ? selected : owner);
      const design = parent && doc.elements[parent]?.props;
      if (design && design.productTheme) {
        const products = designKeys(design.html).filter(id => doc.elements[id].type === "Product");
        values = { ...productStyle(design.productTheme, products.length, design.templateColors), text: "", price: "", detail: "" };
      }
    }
    if (type === "SocialLinks" && !values) values = { socialLinks: profileLinks(socialProfile) };
    if (type === "Offer" && !values) {
      const design = inside?.parent ?? doc.order.find(key => doc.elements[key].type === "Design");
      const colors = design && (doc.elements[design].props.templateColors ?? importedColors(frames[design]));
      const blocks = doc.order.map(key => doc.elements[key]);
      const button = blocks.find(block => block.type === "Button");
      const heading = blocks.find(block => block.type === "Heading");
      values = { templateColors: colors || {
        accent: button?.props.fill ?? heading?.props.color ?? "#6846bf",
        background: "#ffffff", text: "#202133",
      } };
    }
    const next = insertBlock(doc, type, values, at);
    const key = next.order[at];
    if (inside && type === "Product" && values?.productTheme) addedProduct.current = key;
    commit(inside ? placeInDesign(next, inside.parent, key, inside.position) : next, key);
    if (type === "AiPromo" && !values && current.current.elements[key]) setPromoKey(key);
    setPanel(type === "SocialLinks" || type === "Offer" ? "styles" : null);
    if (!inside) requestAnimationFrame(() => document.querySelector('.ev-block[data-selected="true"]')?.scrollIntoView({ block: "nearest" }));
  }

  function addBelow(type: BlockType, values?: Props) {
    if (type === "Product" && !values && block?.type === "Design" && block.props.productTheme) {
      const group = frames[selected]?.querySelector<HTMLElement>('[role="group"][aria-label="Products"]');
      if (group) return add(type, undefined, undefined, { parent: selected, position: { anchor: group, side: "append" } });
    }
    if (slot && owner) add(type, undefined, values, { parent: owner, position: placement(slot) });
    else if (target?.element.isConnected && type !== "Design") {
      add(type, undefined, values, { parent: selected, position: placement(target.element) });
    } else add(type, undefined, values);
  }

  function insertion(over: DragEndEvent["over"]) {
    if (!over || !pointer.current || dragging === "Design") return;
    const key = String(over.id);
    const body = frames[key];
    const rect = body?.ownerDocument.defaultView?.frameElement?.getBoundingClientRect();
    if (!body || !rect) return;
    const x = pointer.current.x - rect.left;
    const y = pointer.current.y - rect.top;
    // Keep narrow outer edges available for adding top-level blocks.
    if (x < 0 || x > rect.width || y < 6 || y > rect.height - 6) return;
    const position = pointPlacement(body, x, y);
    if (position) return { parent: key, position };
  }

  function resetDrag() {
    setDragging(null);
    setLine(undefined);
  }

  function drop({ active, over }: DragEndEvent) {
    resetDrag();
    if (!over || active.id === over.id) return;
    const at = doc.order.indexOf(String(over.id));
    const type = active.data.current?.type as BlockType | undefined;
    const inside = insertion(over);
    const key = String(active.id);
    if (inside) {
      if (type) add(type, undefined, undefined, inside);
      else commit(placeInDesign(doc, inside.parent, key, inside.position), key);
      return;
    }
    const translated = active.rect.current.translated;
    const y = pointer.current?.y ?? (translated && translated.top + translated.height / 2);
    const below = y != null && y > over.rect.top + over.rect.height / 2;
    const destination = at < 0 ? doc.order.length : at + Number(below);
    if (type) add(type, destination);
    else if (!doc.order.includes(key)) {
      const next = removeBlock(doc, key);
      next.elements[key] = doc.elements[key];
      next.order.splice(destination, 0, key);
      commit(next, key);
    } else commit(moveBlock(doc, key, at < 0 ? doc.order.length - 1 : at), key);
  }

  function nativeBlock(key: string) {
    return <InlineBlock block={doc.elements[key]} selected={selected === key} change={p => change(key, p)}
      generatePromo={canGeneratePromo && doc.elements[key].type === "AiPromo" ? () => setPromoKey(key) : undefined}
      chooseImage={card => chooseImage(key, card)}
      cardIndex={cardIndex} selectCard={index => setActiveCard({ key, index })}
      changeProduct={(card, patch) => changeProduct(key, card, patch)} />;
  }

  function changeProduct(key: string, card: number, patch: GridProduct) {
    const products = current.current.elements[key]?.props.products;
    if (!products) return;
    const changes = products.map((_, i) => i === card ? patch : {});
    commit(updateBlock(current.current, key, { products: changes }), key, key + card + Object.keys(patch)[0]);
  }

  function chooseImage(key: string, card?: number, replace?: (image: NewsletterImage) => void) {
    if (busy) return;
    const p = doc.elements[key].props;
    const src = replace ? target?.element.getAttribute("src") ?? undefined
      : card === undefined ? p.src : p.products?.[card].src;
    setImageTarget({ key, card, src, replace });
  }

  function pickImage(image: NewsletterImage) {
    if (!imageTarget) return;
    const { key, card, replace } = imageTarget;
    const draft = current.current;
    const block = draft.elements[key];
    if (!block || (card !== undefined && !block.props.products?.[card]) ||
        (replace && !target?.element.isConnected)) return "This block has changed. Close the gallery and select it again.";
    if (replace) {
      replace(image);
    } else {
      const credit = photoCreditSchema.safeParse(image.attribution);
      if (credit.success) {
        const profile = new URL(credit.data.profileUrl);
        profile.searchParams.set("utm_source", "authentik");
        profile.searchParams.set("utm_medium", "referral");
        credit.data.profileUrl = profile.href;
      }
      const patch = { src: image.src, alt: image.alt, photoCredit: credit.data };
      const changes = card === undefined ? patch : { products: block.props.products!.map((_, i) => i === card ? patch : {}) };
      commit(updateBlock(draft, key, changes), key);
    }
    setImageTarget(undefined);
  }

  async function generate() {
    if (busy || prompt.trim().length < 3) return;
    setBusy(true);
    try {
      const original = documentSchema.safeParse(doc);
      if (!original.success) throw new Error("Check your links and image URLs before using AI.");
      let next: NewsletterV1 | undefined;
      let replaceEmail = false;
      const productTheme = doc.elements[owner ?? selected]?.props.productTheme
        ?? doc.order.map(key => doc.elements[key].props.productTheme).find(Boolean);
      if (htmlManual) {
        // Expand every embedded product and manual block with the delivery
        // renderer. Only the complete HTML and the instruction go to Ask AI.
        const design = doc.order.length === 1 && doc.elements[doc.order[0]]?.type === "Design"
          ? doc.elements[doc.order[0]].props : undefined;
        let html = design?.html ?? "";
        if (doc.order.length && (!design || designKeys(html).length)) {
          const rendered = await apiRequest("POST", "/api/newsletters/editor-v1/render", { ...original.data, forPromotionAI: true }, { shopId });
          html = (await rendered.json()).html;
        }
        if (typeof html !== "string" || (doc.order.length && !html.trim())) throw new Error("Couldn’t render this email.");
        if (html.length > 64_000) throw new Error("The email HTML is too large. Shorten it before using AI.");
        if (current.current !== doc) throw new Error("Your draft changed while rendering. Try again.");
        const response = await apiRequest("POST", "/api/newsletters/ai/editor-manual-v2", { prompt, html }, { shopId });
        const revised = (await response.json()).html;
        if (typeof revised !== "string" || !revised.trim().startsWith("<")) throw new Error("Expected an HTML email.");
        next = restorePromotionHtml(doc, revised, { productTheme, templateColors: design?.templateColors });
      } else if (promotion && doc.order.length) {
        const revision = preparePromotionRevision(doc, selected, target?.element);
        if (revision.fields.length) {
          const response = await apiRequest("POST", "/api/newsletters/ai/editor-v1",
            { prompt, promotion, fields: revision.fields }, { shopId });
          const result = await response.json();
          const route = promotionRoute.safeParse(result);
          if (route.success) replaceEmail = route.data.route === "new";
          else next = revision.apply(result);
          if (current.current !== doc) throw new Error("Your draft changed while AI was working. Try again.");
        }
      }
      const designKey = promotion && owner ? owner : selected;
      const design = doc.elements[designKey];
      if (!next && replaceEmail && (productTheme || !starter)) {
        // Only an explicit new email may discard the current products.
        const theme = productTheme ?? "market";
        const response = await apiRequest("POST", "/api/newsletters/ai/editor-v2",
          { prompt, promotion: true, theme }, { shopId });
        next = productDocument(theme, draftSchema.parse(await response.json()).letter);
      } else if (!next && design?.type === "Design") {
        const source = design.props.html!;
        const slots = designKeys(source);
        // V1 allows editing the body before the name and subject are filled in.
        const currentDesign = {
          html: source.replace(designSlot, (_, id) => `<div>[V1_BLOCK_${id}]</div>`),
          title: title.trim() || "Untitled", subject: subject.trim() || "Untitled",
        };
        const response = await apiRequest("POST", "/api/newsletters/ai/editor-v3",
          starter && (!promotion || replaceEmail) ? { prompt, promotion, ...starter } : { prompt, promotion, current: currentDesign }, { shopId });
        const { html } = v3DraftSchema.parse(await response.json());
        const restored = html.replace(/<div>\[V1_BLOCK_(b_[\w-]+)\]<\/div>/g, (token, id) =>
          slots.includes(id) ? `<div data-v1-block="${id}"></div>` : token);
        next = updateBlock(doc, designKey, { html: restored });
        if (!documentSchema.safeParse(next).success) {
          throw new Error("AI changed the inserted blocks. Your design is unchanged.");
        }
      } else if (!next) {
        const response = await apiRequest("POST", "/api/newsletters/ai/editor-v1", { document: original.data, prompt, promotion }, { shopId });
        next = documentSchema.parse((await response.json()).document);
      }
      if (current.current !== doc) throw new Error("Your draft changed while AI was working. Try again to keep those edits.");
      // Compare normalized props so key order alone never changes the selection.
      const changed = Object.keys(next.elements).find(k => JSON.stringify(next.elements[k]) !== JSON.stringify(original.data.elements[k]));
      commit(next, changed);
      setPrompt("");
      setPanel(null);
      toast({ title: promotion ? "Promotional email updated" : "Newsletter updated", description: "Use Undo to restore the previous version." });
    } catch (error) {
      toast({ title: "Could not update the draft", description: (error as Error).message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  return <div className="ev" data-panel={panel} data-dragging={!!dragging} onKeyDown={e => {
    if (!promoKey && !imageTarget && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z" && !(e.target as Element).closest("input,textarea")) {
      e.preventDefault();
      history(e.shiftKey);
    }
  }}>
    {promoKey && doc.elements[promoKey]?.type === "AiPromo" && <AiPromo key={shopId} shopId={shopId}
      onClose={() => setPromoKey(undefined)} onApply={(src, alt) => {
        commit(updateBlock(current.current, promoKey, { src, alt }), promoKey);
        setPromoKey(undefined);
      }} />}
    {imageTarget && <NewsletterImagePicker gallery generated src={imageTarget.src} shopId={shopId}
      onClose={() => setImageTarget(undefined)} onPick={pickImage} />}
    <DndContext sensors={sensors} collisionDetection={args => {
      pointer.current = args.pointerCoordinates;
      if (!args.pointerCoordinates) return closestCenter(args);
      const hits = pointerWithin(args);
      const blocks = hits.filter(item => item.id !== "paper");
      return blocks.length ? blocks : hits;
    }} onDragStart={({ active }) => {
      setDragging(active.data.current?.type ?? doc.elements[String(active.id)]?.type);
    }} onDragMove={({ over }) => {
      const hit = insertion(over);
      setLine(hit && { key: hit.parent, top: hit.position.top, width: hit.position.width, left: hit.position.left });
    }} onDragCancel={resetDrag} onDragEnd={drop}>
      <aside className="ev-left">
        <div className="ev-head"><strong><PanelsTopLeft size={17} /> {htmlManual ? "Manual Editor v2" : "Editor v1"}</strong>
          <button className="ev-small" aria-label="Close blocks" onClick={() => setPanel(null)}><X size={16} /></button>
        </div>
        <div className="ev-palette">
          <div className="ev-tabs">
            <button aria-pressed={!templates} onClick={() => setTemplates(false)}>Blocks</button>
            <button aria-pressed={templates} onClick={() => setTemplates(true)}>Templates</button>
          </div>
          {templates ? <Templates promotion={promotion} disabled={busy} publisher={publisher} theme={starter?.theme}
            defaultTheme={defaultTheme} onDefaultTheme={onDefaultTheme} onApply={next => {
            commit(next, next.order[0]);
            setTemplates(false);
            setPanel(null);
          }}/> : <>
            <div className="ev-tiles">{blockTypes.filter(type => type !== "AiPromo" || canGeneratePromo).map(type => <Tile key={type} type={type} add={() => addBelow(type)} />)}</div>
            <p>{promotion && block?.props.productTheme
              ? "Click Product to add a matching item. Edit names and prices here, then set links in Properties."
              : "Drag a block onto the page or click to insert it below the selection."}</p>
          </>}
        </div>
        <div className="ev-ai">
          <strong><Sparkles size={16} /> Ask AI{starter && " · " + newsletterLayouts[starter.theme].label}</strong>
          <textarea aria-label="Ask AI" value={prompt} disabled={busy} maxLength={2000}
            onChange={e => setPrompt(e.target.value)} placeholder={promotion
              ? "Describe a change or a new email. Include product names, prices and links…" : starter ? "Describe a newsletter for this theme…"
              : block?.type === "Design" ? "Describe a change to this design…" : "Describe a new email or ask for an edit…"}
            onKeyDown={e => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void generate(); }} />
          <button disabled={busy || prompt.trim().length < 3} onClick={generate}>
            {busy ? <Loader2 className="animate-spin" size={15} /> : <ArrowUp size={15} />}
            {busy ? "Working…" : "Generate"}
          </button>
        </div>
      </aside>

      <section className="ev-center">
        <div className="ev-bar">
          <button className="ev-small" aria-label="Show blocks" onClick={() => setPanel("blocks")}><LayoutGrid /></button>
          <button disabled={!past.current.length} title="Undo" aria-label="Undo" onClick={() => history()}><Undo2 /></button>
          <button disabled={!future.current.length} title="Redo" aria-label="Redo" onClick={() => history(true)}><Redo2 /></button>
          <div className="ev-tabs">
            <button aria-label="Desktop" title="Desktop" aria-pressed={!mobile} onClick={() => setMobile(false)}><Monitor /></button>
            <button aria-label="Mobile" title="Mobile" aria-pressed={mobile} onClick={() => setMobile(true)}><Smartphone /></button>
          </div>
          <span>{count + (count === 1 ? " block" : " blocks")}</span>
          <button className="ev-small" aria-label="Show properties" disabled={!block} onClick={() => setPanel("styles")}><SlidersHorizontal /></button>
        </div>
        <div className="ev-scroll">
          <div className="ev-meta">
            <label>Name<input value={title} placeholder={nameLabel} aria-label={nameLabel} aria-invalid={titleError}
              data-testid="input-newsletter-title" onChange={e => onTitle(e.target.value)} /></label>
            <label>Subject<input value={subject} placeholder="What readers see in their inbox" aria-label="Email subject line"
              data-testid="input-newsletter-subject" onChange={e => onSubject(e.target.value)} /></label>
          </div>
          <Paper order={doc.order} mobile={mobile}>
            {doc.order.map(key => <SortableBlock key={key} id={key} type={doc.elements[key].type} selected={selected === key} select={() => select(key)}>
              {line?.key === key && <div className="ev-insert-line" style={{ top: line.top, width: line.width, left: line.left }} />}
              {doc.elements[key].type === "Design" ? <Design html={doc.elements[key].props.html!} history={history}
                onReady={body => setFrames(prev => ({ ...prev, [key]: body }))}
                renderBlock={id => doc.elements[id] && <NestedBlock id={id} type={doc.elements[id].type}
                  selected={selected === id} select={() => select(id)}>{nativeBlock(id)}</NestedBlock>}
                onSelect={selection => {
                  if (selection) {
                    select(key);
                    setDesignTarget({ key, selection });
                  } else setDesignTarget(previous => previous?.key === key ? undefined : previous);
                }}
                onChange={(html, group) => commit(updateBlock(current.current, key, { html }), key, group && key + group)}
              /> : nativeBlock(key)}
            </SortableBlock>)}
          </Paper>
        </div>
      </section>

      <aside className="ev-right" ref={properties}>
        <div className="ev-head"><strong><SlidersHorizontal size={16} /> Properties</strong>
          <button className="ev-small" aria-label="Close properties" onClick={() => setPanel(null)}><X size={16} /></button>
        </div>
        {block ? <Inspector socialProfile={socialProfile} block={block} index={index} count={doc.order.length} total={count} slot={slot}
          change={p => change(selected, p)} chooseImage={() => chooseImage(selected, block.type === "ProductGrid" ? cardIndex : undefined)}
          cardIndex={cardIndex} selectCard={i => setActiveCard({ key: selected, index: i })}
          changeProduct={patch => changeProduct(selected, cardIndex, patch)}
          move={at => commit(owner && slot ? editPart(doc, owner, slot, at < index ? "up" : "down") : moveBlock(doc, selected, at))}
          duplicate={() => addBelow(block.type, block.props)}
          remove={() => commit(removeBlock(doc, selected), owner || doc.order[index + 1] || doc.order[index - 1])}>
          {block.type === "AiPromo" && canGeneratePromo && <button className="ev-upload ev-promo" onClick={() => setPromoKey(selected)}>
            <Sparkles size={16}/>{block.props.src ? "Generate another promo" : "Create promo"}
          </button>}
          {block.type === "Design" && <DesignProperties
            selection={target} edit={(element, action) => commit(editPart(doc, selected, element, action))}
            chooseImage={replace => chooseImage(selected, undefined, replace)} />}
        </Inspector>
          : <p>Select a block to edit its appearance.</p>}
      </aside>
      <DragOverlay dropAnimation={null}>{dragging && <div className="ev-drag"><GripVertical size={16} />{blockLabel(dragging)}</div>}</DragOverlay>
    </DndContext>
  </div>;
}
