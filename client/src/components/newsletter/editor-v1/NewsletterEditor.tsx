import { useRef, useState, type ReactNode } from "react";
import {
  DndContext, DragOverlay, PointerSensor, KeyboardSensor, useDraggable, useDroppable,
  useSensor, useSensors, closestCenter, pointerWithin, type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Columns2, Columns3, GripVertical, Heading, Image, LetterText, Minus, MousePointerClick, MoveVertical,
  ShoppingBag, Sparkles, Monitor, Smartphone, Undo2, Redo2, LayoutGrid, SlidersHorizontal,
  FileText, SquareDashed, ArrowUp, Loader2, PanelsTopLeft, X,
} from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import {
  blockLabel, blockTypes, documentSchema, insertBlock, updateBlock, moveBlock, removeBlock, template,
  type NewsletterV1, type GridProduct, type Props, type BlockType,
} from "@shared/newsletterV1";
import { v3DraftSchema } from "@shared/newsletterV3";
import { Design, DesignProperties, type DesignSelection } from "./Design";
import { InlineBlock } from "./InlineBlock";
import { Inspector } from "./Inspector";
import "./editor.css";

const icons = { Design: PanelsTopLeft, Heading, Text: LetterText, Button: MousePointerClick, Image, Columns: Columns2, Product: ShoppingBag, ProductGrid: Columns3, Divider: Minus, Spacer: MoveVertical };

function Tile({ type, add }: { type: BlockType; add: () => void }) {
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({ id: "new-" + type, data: { type } });
  const Icon = icons[type];
  return <button ref={setNodeRef} {...listeners} {...attributes} onClick={add} aria-label={"Add " + blockLabel(type)} data-type={type}
    className="ev-tile" style={{ opacity: isDragging ? 0.4 : 1 }}>
    <Icon size={20} />{blockLabel(type)}{type === "ProductGrid" && <span>3 across</span>}
  </button>;
}

function SortableBlock({ id, type, selected, select, children }: {
  id: string; type: BlockType; selected: boolean; select: () => void; children: ReactNode;
}) {
  const { setNodeRef, setActivatorNodeRef, attributes, listeners, transform, transition, isDragging, isOver } = useSortable({ id });
  return <div ref={setNodeRef} className="ev-block" data-block={type} data-selected={selected} data-over={isOver}
    onClick={select} onFocus={select} style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.35 : 1 }}>
    <button ref={setActivatorNodeRef} className="ev-grip" {...attributes} {...listeners} title={"Drag " + blockLabel(type)}
      aria-label={"Drag " + blockLabel(type)}><GripVertical size={16} /></button>
    {children}
  </div>;
}

function Paper({ children, order, mobile }: { children: ReactNode; order: string[]; mobile: boolean }) {
  const { setNodeRef, isOver } = useDroppable({ id: "paper" });
  return <div ref={setNodeRef} className="ev-paper" data-mobile={mobile} data-over={isOver}>
    <SortableContext items={order} strategy={verticalListSortingStrategy}>{children}</SortableContext>
    {!order.length && <div className="ev-empty"><SquareDashed size={28} /><strong>Drop a block here</strong>
      <span>Or describe your newsletter to AI.</span></div>}
  </div>;
}

interface EditorProps {
  document: NewsletterV1;
  onChange: (value: NewsletterV1) => void;
  title: string;
  subject: string;
  titleError: boolean;
  onTitle: (title: string) => void;
  onSubject: (subject: string) => void;
}

export default function NewsletterEditor({ document: doc, onChange, title, subject, titleError, onTitle, onSubject }: EditorProps) {
  const [selected, select] = useState(doc.order.find(key => doc.elements[key].type === "Design") ?? doc.order[1] ?? doc.order[0]);
  const [designTarget, setDesignTarget] = useState<{ key: string; selection: DesignSelection }>();
  const [panel, setPanel] = useState<"blocks" | "styles" | null>(null);
  const [mobile, setMobile] = useState(false);
  const [templates, setTemplates] = useState(false);
  const [dragging, setDragging] = useState<BlockType | null>(null);
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState<"upload" | "ai" | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const imageTarget = useRef<{ key: string; card?: number; replace?: (url: string) => void }>({ key: "" });
  const [activeCard, setActiveCard] = useState({ key: "", index: 0 });
  const cardIndex = activeCard.key === selected ? activeCard.index : 0;
  const current = useRef(doc);
  current.current = doc;
  const past = useRef<NewsletterV1[]>([]);
  const future = useRef<NewsletterV1[]>([]);
  const lastEdit = useRef({ key: "", time: 0 });
  const { toast } = useToast();
  const block = doc.elements[selected];
  const index = doc.order.indexOf(selected);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  function publish(next: NewsletterV1, key: string) {
    current.current = next;
    onChange(next);
    select(next.elements[key] ? key : next.order[0]);
  }

  function commit(next: NewsletterV1, key = selected, group = "") {
    if (next === current.current) return;
    if (next.order.length > 100) {
      toast({ title: "A newsletter can have up to 100 blocks." });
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
    commit(updateBlock(current.current, key, values), key, key + Object.keys(values)[0]);
  }

  function add(type: BlockType, at = index < 0 ? doc.order.length : index + 1, values?: Props) {
    const next = insertBlock(doc, type, values, at);
    commit(next, next.order[at]);
    setPanel(null);
    requestAnimationFrame(() => document.querySelector('.ev-block[data-selected="true"]')?.scrollIntoView({ block: "nearest" }));
  }

  function drop({ active, over }: DragEndEvent) {
    setDragging(null);
    if (!over || active.id === over.id) return;
    const at = doc.order.indexOf(String(over.id));
    const type = active.data.current?.type as BlockType | undefined;
    if (type) {
      const top = active.rect.current.translated;
      const below = top && top.top + top.height / 2 > over.rect.top + over.rect.height / 2;
      add(type, at < 0 ? doc.order.length : at + Number(!!below));
    } else {
      const key = String(active.id);
      commit(moveBlock(doc, key, at < 0 ? doc.order.length - 1 : at), key);
    }
  }

  function changeProduct(key: string, card: number, patch: GridProduct) {
    const products = current.current.elements[key]?.props.products;
    if (!products) return;
    const changes = products.map((_, i) => i === card ? patch : {});
    commit(updateBlock(current.current, key, { products: changes }), key, key + card + Object.keys(patch)[0]);
  }

  function chooseImage(key: string, card?: number, replace?: (url: string) => void) {
    if (busy) return;
    imageTarget.current = { key, card, replace };
    fileInput.current?.click();
  }

  async function upload(file: File) {
    const { key, card, replace } = imageTarget.current;
    const body = new FormData();
    body.append("file", file);
    setBusy("upload");
    try {
      const response = await apiRequest("POST", "/api/newsletter-images/upload", body);
      const { url } = await response.json();
      if (!url || !current.current.elements[key]) return;
      if (replace) replace(url);
      else if (card === undefined) change(key, { src: url });
      else changeProduct(key, card, { src: url });
    } catch (error) {
      toast({ title: "Upload failed", description: (error as Error).message, variant: "destructive" });
    } finally { setBusy(null); }
  }

  async function generate() {
    if (busy || prompt.trim().length < 3) return;
    setBusy("ai");
    try {
      const original = documentSchema.safeParse(doc);
      if (!original.success) throw new Error("Check your links and image URLs before using AI.");
      let next: NewsletterV1;
      if (block?.type === "Design") {
        const response = await apiRequest("POST", "/api/newsletters/ai/editor-v3", {
          prompt, current: { html: block.props.html, title, subject },
        });
        const { html } = v3DraftSchema.parse(await response.json());
        next = updateBlock(doc, selected, { html });
      } else {
        const response = await apiRequest("POST", "/api/newsletters/ai/editor-v1", { document: original.data, prompt });
        next = documentSchema.parse((await response.json()).document);
      }
      if (current.current !== doc) throw new Error("Your draft changed while AI was working. Try again to keep those edits.");
      // Compare normalized props so key order alone never changes the selection.
      const changed = next.order.find(k => JSON.stringify(next.elements[k]) !== JSON.stringify(original.data.elements[k]));
      commit(next, changed);
      setPrompt("");
      setPanel(null);
      toast({ title: "Newsletter updated", description: "Use Undo to restore the previous version." });
    } catch (error) {
      toast({ title: "Could not update the draft", description: (error as Error).message, variant: "destructive" });
    } finally { setBusy(null); }
  }

  return <div className="ev" data-panel={panel} data-dragging={!!dragging} onKeyDown={e => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z" && !(e.target as Element).closest("input,textarea")) {
      e.preventDefault();
      history(e.shiftKey);
    }
  }}>
    <input type="file" hidden ref={fileInput} accept="image/png,image/jpeg,image/webp" onChange={e => {
      const file = e.target.files?.[0];
      if (file && !busy) void upload(file);
      e.target.value = "";
    }} />
    <DndContext sensors={sensors} collisionDetection={args => {
      if (!args.pointerCoordinates) return closestCenter(args);
      const hits = pointerWithin(args);
      const blocks = hits.filter(item => item.id !== "paper");
      return blocks.length ? blocks : hits;
    }} onDragStart={({ active }) => {
      setDragging(active.data.current?.type ?? doc.elements[String(active.id)]?.type);
    }} onDragCancel={() => setDragging(null)} onDragEnd={drop}>
      <aside className="ev-left">
        <div className="ev-head"><strong><PanelsTopLeft size={17} /> Editor v1</strong>
          <button className="ev-small" aria-label="Close blocks" onClick={() => setPanel(null)}><X size={16} /></button>
        </div>
        <div className="ev-palette">
          <div className="ev-tabs">
            <button aria-pressed={!templates} onClick={() => setTemplates(false)}>Blocks</button>
            <button aria-pressed={templates} onClick={() => setTemplates(true)}>Templates</button>
          </div>
          {templates ? <div className="ev-templates">
            {([["Letter", FileText], ["Showcase", ShoppingBag], ["Blank", SquareDashed]] as const).map(([name, Icon]) =>
              <button key={name} onClick={() => { const next = template(name); commit(next, next.order[0]); setPanel(null); }}>
                <Icon size={18} />{name}
              </button>)}
            <p>Choose a layout to replace the body. Undo restores your previous version.</p>
          </div> : <>
            <div className="ev-tiles">{blockTypes.map(type => <Tile key={type} type={type} add={() => add(type)} />)}</div>
            <p>Drag a block onto the page or click to insert it below the selection.</p>
          </>}
        </div>
        <div className="ev-ai">
          <strong><Sparkles size={16} /> Ask AI</strong>
          <textarea aria-label="Ask AI" value={prompt} disabled={busy === "ai"} maxLength={2000}
            onChange={e => setPrompt(e.target.value)} placeholder={block?.type === "Design" ? "Describe a change to this design…" : "Describe a new email or ask for an edit…"}
            onKeyDown={e => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void generate(); }} />
          <button disabled={!!busy || prompt.trim().length < 3} onClick={generate}>
            {busy === "ai" ? <Loader2 className="animate-spin" size={15} /> : <ArrowUp size={15} />}
            {busy === "ai" ? "Working…" : "Generate"}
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
          <span>{busy === "upload" ? "Uploading…" : doc.order.length + (doc.order.length === 1 ? " block" : " blocks")}</span>
          <button className="ev-small" aria-label="Show properties" disabled={!block} onClick={() => setPanel("styles")}><SlidersHorizontal /></button>
        </div>
        <div className="ev-scroll">
          <div className="ev-meta">
            <label>Name<input value={title} placeholder="Newsletter name" aria-label="Newsletter name" aria-invalid={titleError}
              data-testid="input-newsletter-title" onChange={e => onTitle(e.target.value)} /></label>
            <label>Subject<input value={subject} placeholder="What readers see in their inbox" aria-label="Email subject line"
              data-testid="input-newsletter-subject" onChange={e => onSubject(e.target.value)} /></label>
          </div>
          <Paper order={doc.order} mobile={mobile}>
            {doc.order.map(key => <SortableBlock key={key} id={key} type={doc.elements[key].type} selected={selected === key} select={() => select(key)}>
              {doc.elements[key].type === "Design" ? <Design html={doc.elements[key].props.html!} history={history}
                onSelect={selection => {
                  if (selection) {
                    select(key);
                    setDesignTarget({ key, selection });
                  } else setDesignTarget(previous => previous?.key === key ? undefined : previous);
                }}
                onChange={(html, group) => commit(updateBlock(current.current, key, { html }), key, group && key + group)}
              /> : <InlineBlock block={doc.elements[key]} selected={selected === key} change={p => change(key, p)}
                chooseImage={card => chooseImage(key, card)}
                cardIndex={cardIndex} selectCard={index => setActiveCard({ key, index })}
                changeProduct={(card, patch) => changeProduct(key, card, patch)} />}
            </SortableBlock>)}
          </Paper>
        </div>
      </section>

      <aside className="ev-right">
        <div className="ev-head"><strong><SlidersHorizontal size={16} /> Properties</strong>
          <button className="ev-small" aria-label="Close properties" onClick={() => setPanel(null)}><X size={16} /></button>
        </div>
        {block ? <Inspector block={block} index={index} count={doc.order.length}
          change={p => change(selected, p)} chooseImage={() => chooseImage(selected, block.type === "ProductGrid" ? cardIndex : undefined)}
          cardIndex={cardIndex} selectCard={i => setActiveCard({ key: selected, index: i })}
          changeProduct={patch => changeProduct(selected, cardIndex, patch)}
          move={at => commit(moveBlock(doc, selected, at))}
          duplicate={() => add(block.type, index + 1, block.props)}
          remove={() => commit(removeBlock(doc, selected), doc.order[index + 1] ?? doc.order[index - 1])}>
          {block.type === "Design" && <DesignProperties
            selection={designTarget?.key === selected ? designTarget.selection : undefined}
            chooseImage={replace => chooseImage(selected, undefined, replace)} />}
        </Inspector>
          : <p>Select a block to edit its appearance.</p>}
      </aside>
      <DragOverlay dropAnimation={null}>{dragging && <div className="ev-drag"><GripVertical size={16} />{blockLabel(dragging)}</div>}</DragOverlay>
    </DndContext>
  </div>;
}
