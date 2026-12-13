import React, { useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Clock,
  CloudSun,
  Folder,
  FolderPlus,
  GripVertical,
  Home,
  Layers,
  LayoutGrid,
  Monitor,
  Palette,
  Pencil,
  Plus,
  RotateCcw,
  Settings,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { AppConfig, MonitorInfo, WidgetConfig } from "../../types/config";

export type NavSelection =
  | { kind: "general" }
  | { kind: "style" }
  | { kind: "display"; monitorId: string }
  | { kind: "view"; viewId: string }
  | { kind: "group"; viewId: string; groupId: string }
  | { kind: "widget"; viewId: string; groupId: string; widgetId: string }
  | { kind: "standalone"; viewId: string; widgetId: string }
  | { kind: "add-widget"; viewId: string; groupId: string | null };

type DragPayload =
  | { type: "widget"; viewId: string; groupId: string | null; widgetId: string }
  | { type: "group"; viewId: string; groupId: string };

interface SettingsSidebarProps {
  config: AppConfig;
  monitors: MonitorInfo[];
  nav: NavSelection;
  expandedViews: Record<string, boolean>;
  onSelectNav: (next: NavSelection) => void;
  onToggleViewExpanded: (viewId: string, currentlyOpen: boolean) => void;
  onMoveWidget: (
    srcViewId: string,
    srcGroupId: string | null,
    widgetId: string,
    dstViewId: string,
    dstGroupId: string | null,
    beforeWidgetId?: string,
  ) => void;
  onMoveGroup: (
    srcViewId: string,
    groupId: string,
    dstViewId: string,
    beforeGroupId?: string,
  ) => void;
  onQuickAddGroup: (viewId: string) => void;
  onDeleteGroup: (viewId: string, groupId: string) => void;
  onQuickDeleteWidget: (viewId: string, groupId: string | null, widgetId: string) => void;
  onAddView: () => void;
  onToggleEditMode: () => void;
  onRevertEdit: () => void;
}

function renderViewIcon(icon: string) {
  if (icon === "trending-up") return <TrendingUp size={13} />;
  if (icon === "layers") return <Layers size={13} />;
  if (icon === "grid") return <LayoutGrid size={13} />;
  return <Home size={13} />;
}

function renderWidgetIcon(w: WidgetConfig) {
  if (w.kind === "clock") return <Clock size={12} />;
  if (w.kind === "weather") return <CloudSun size={12} />;
  return <TrendingUp size={12} />;
}

interface SidebarWidgetRowProps {
  widget: WidgetConfig;
  viewId: string;
  groupId: string | null;
  indentClass: string;
  isActive: boolean;
  isDragging: boolean;
  isDropTarget: boolean;
  onSelect: () => void;
  onStartDrag: () => void;
  onEndDrag: () => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDragLeave?: () => void;
  onDrop?: (e: React.DragEvent) => void;
  onDelete: () => void;
}

const SidebarWidgetRow: React.FC<SidebarWidgetRowProps> = ({
  widget,
  indentClass,
  isActive,
  isDragging,
  isDropTarget,
  onSelect,
  onStartDrag,
  onEndDrag,
  onDragOver,
  onDragLeave,
  onDrop,
  onDelete,
}) => (
  <div
    draggable
    className={`nav-item ${indentClass} nav-item--draggable ${
      isActive ? "nav-item--active" : ""
    } ${isDragging ? "nav-item--dragging" : ""} ${isDropTarget ? "nav-item--drop-target" : ""}`}
    onClick={onSelect}
    onDragStart={(e) => {
      e.stopPropagation();
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", widget.id);
      onStartDrag();
    }}
    onDragEnd={onEndDrag}
    onDragOver={onDragOver}
    onDragLeave={onDragLeave}
    onDrop={onDrop}
  >
    <GripVertical size={11} className="nav-drag-grip" />
    {renderWidgetIcon(widget)}
    <span className="nav-item__text">{widget.name}</span>
    <span className="nav-item__quick">
      <button
        type="button"
        className="nav-mini-btn nav-mini-btn--danger"
        title="Usuń widżet"
        onClick={(e) => {
          e.stopPropagation();
          onDelete();
        }}
      >
        <Trash2 size={11} />
      </button>
    </span>
  </div>
);

export const SettingsSidebar: React.FC<SettingsSidebarProps> = ({
  config,
  monitors,
  nav,
  expandedViews,
  onSelectNav,
  onToggleViewExpanded,
  onMoveWidget,
  onMoveGroup,
  onQuickAddGroup,
  onDeleteGroup,
  onQuickDeleteWidget,
  onAddView,
  onToggleEditMode,
  onRevertEdit,
}) => {
  const [dragging, setDragging] = useState<DragPayload | null>(null);
  const [dropKey, setDropKey] = useState<string | null>(null);

  const endDrag = () => {
    setDragging(null);
    setDropKey(null);
  };

  const defaultView = config.views[0];
  const defaultGroup = defaultView?.groups[0];

  return (
    <aside className="settings-sidebar">
      <div className="settings-sidebar__scroll">
        <div className="nav-label">USTAWIENIA APLIKACJI</div>
        <button
          type="button"
          className={`nav-item ${nav.kind === "general" ? "nav-item--active" : ""}`}
          onClick={() => onSelectNav({ kind: "general" })}
        >
          <Settings size={14} /> <span>Ogólne</span>
        </button>
        <button
          type="button"
          className={`nav-item ${nav.kind === "style" ? "nav-item--active" : ""}`}
          onClick={() => onSelectNav({ kind: "style" })}
        >
          <Palette size={14} /> <span>Styl</span>
        </button>

        <div className="nav-label">WYŚWIETLACZE</div>
        {monitors.map((m) => {
          const active = nav.kind === "display" && nav.monitorId === m.id;
          const enabled = config.displays[m.id]?.enabled ?? m.isPrimary;
          return (
            <button
              key={m.id}
              type="button"
              className={`nav-item ${active ? "nav-item--active" : ""}`}
              onClick={() => onSelectNav({ kind: "display", monitorId: m.id })}
            >
              <Monitor size={14} />
              <span className="nav-item__text">{m.label}</span>
              <span
                className={`nav-dot ${enabled ? "nav-dot--on" : ""}`}
                title={enabled ? "Aktywny" : "Ukryty"}
              />
            </button>
          );
        })}

        <div
          className="nav-label"
          title="Upuść widżet na Widok, aby wyjąć go poza grupę, lub na Grupę, aby go zgrupować"
        >
          WIDOKI (PRZECIĄGAJ MYSZKĄ)
        </div>
        {config.views.map((view) => {
          const isOpen = expandedViews[view.id] ?? true;
          const isViewActive = nav.kind === "view" && nav.viewId === view.id;
          const viewDropId = `view:${view.id}`;
          const standaloneList = view.standaloneWidgets ?? [];

          return (
            <div key={view.id} className="nav-tree">
              <div
                className={`nav-item ${isViewActive ? "nav-item--active" : ""} ${
                  dropKey === viewDropId ? "nav-item--drop-target" : ""
                }`}
                onDragOver={(e) => {
                  if (!dragging) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                  if (dropKey !== viewDropId) setDropKey(viewDropId);
                }}
                onDragLeave={() => {
                  if (dropKey === viewDropId) setDropKey(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragging?.type === "widget") {
                    onMoveWidget(
                      dragging.viewId,
                      dragging.groupId,
                      dragging.widgetId,
                      view.id,
                      null,
                    );
                  } else if (dragging?.type === "group") {
                    onMoveGroup(dragging.viewId, dragging.groupId, view.id);
                  }
                  endDrag();
                }}
              >
                <button
                  type="button"
                  className="nav-chevron"
                  onClick={() => onToggleViewExpanded(view.id, isOpen)}
                >
                  {isOpen ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                </button>
                <button
                  type="button"
                  className="nav-item__main"
                  onClick={() => onSelectNav({ kind: "view", viewId: view.id })}
                >
                  {renderViewIcon(view.icon)}
                  <span>{view.name}</span>
                </button>
                <span className="nav-item__quick">
                  <button
                    type="button"
                    className="nav-mini-btn"
                    title="Dodaj widżet (bez grupy) do tego widoku"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectNav({ kind: "add-widget", viewId: view.id, groupId: null });
                    }}
                  >
                    <Plus size={11} />
                  </button>
                  <button
                    type="button"
                    className="nav-mini-btn"
                    title="Dodaj nową grupę do tego widoku"
                    onClick={(e) => {
                      e.stopPropagation();
                      onQuickAddGroup(view.id);
                    }}
                  >
                    <FolderPlus size={11} />
                  </button>
                </span>
              </div>

              {isOpen && (
                <>
                  {view.groups.map((grp) => {
                    const isGrpActive =
                      nav.kind === "group" && nav.viewId === view.id && nav.groupId === grp.id;
                    const grpDropId = `group:${view.id}:${grp.id}`;
                    const isDraggingThisGrp =
                      dragging?.type === "group" &&
                      dragging.viewId === view.id &&
                      dragging.groupId === grp.id;

                    return (
                      <div key={grp.id} className="nav-tree__group">
                        <div
                          draggable
                          className={`nav-item nav-item--indent-1 nav-item--draggable ${
                            isGrpActive ? "nav-item--active" : ""
                          } ${isDraggingThisGrp ? "nav-item--dragging" : ""} ${
                            dropKey === grpDropId ? "nav-item--drop-target" : ""
                          }`}
                          onClick={() =>
                            onSelectNav({ kind: "group", viewId: view.id, groupId: grp.id })
                          }
                          onDragStart={(e) => {
                            e.dataTransfer.effectAllowed = "move";
                            e.dataTransfer.setData("text/plain", grp.id);
                            setDragging({ type: "group", viewId: view.id, groupId: grp.id });
                          }}
                          onDragEnd={endDrag}
                          onDragOver={(e) => {
                            if (!dragging) return;
                            e.preventDefault();
                            e.dataTransfer.dropEffect = "move";
                            if (dropKey !== grpDropId) setDropKey(grpDropId);
                          }}
                          onDragLeave={() => {
                            if (dropKey === grpDropId) setDropKey(null);
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            if (dragging?.type === "widget") {
                              onMoveWidget(
                                dragging.viewId,
                                dragging.groupId,
                                dragging.widgetId,
                                view.id,
                                grp.id,
                              );
                            } else if (dragging?.type === "group") {
                              onMoveGroup(dragging.viewId, dragging.groupId, view.id, grp.id);
                            }
                            endDrag();
                          }}
                        >
                          <GripVertical size={11} className="nav-drag-grip" />
                          <Folder size={13} />
                          <span className="nav-item__text">{grp.title}</span>
                          <span className="nav-item__quick">
                            <button
                              type="button"
                              className="nav-mini-btn"
                              title="Dodaj widżet do tej grupy"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectNav({
                                  kind: "add-widget",
                                  viewId: view.id,
                                  groupId: grp.id,
                                });
                              }}
                            >
                              <Plus size={11} />
                            </button>
                            <button
                              type="button"
                              className="nav-mini-btn nav-mini-btn--danger"
                              title="Usuń grupę"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteGroup(view.id, grp.id);
                              }}
                            >
                              <Trash2 size={11} />
                            </button>
                          </span>
                        </div>

                        {grp.widgets.map((w) => {
                          const wDropId = `widget:${view.id}:${grp.id}:${w.id}`;
                          return (
                            <SidebarWidgetRow
                              key={w.id}
                              widget={w}
                              viewId={view.id}
                              groupId={grp.id}
                              indentClass="nav-item--indent-2"
                              isActive={
                                nav.kind === "widget" &&
                                nav.viewId === view.id &&
                                nav.groupId === grp.id &&
                                nav.widgetId === w.id
                              }
                              isDragging={dragging?.type === "widget" && dragging.widgetId === w.id}
                              isDropTarget={dropKey === wDropId}
                              onSelect={() =>
                                onSelectNav({
                                  kind: "widget",
                                  viewId: view.id,
                                  groupId: grp.id,
                                  widgetId: w.id,
                                })
                              }
                              onStartDrag={() =>
                                setDragging({
                                  type: "widget",
                                  viewId: view.id,
                                  groupId: grp.id,
                                  widgetId: w.id,
                                })
                              }
                              onEndDrag={endDrag}
                              onDragOver={(e) => {
                                if (dragging?.type !== "widget") return;
                                e.preventDefault();
                                e.dataTransfer.dropEffect = "move";
                                if (dropKey !== wDropId) setDropKey(wDropId);
                              }}
                              onDragLeave={() => {
                                if (dropKey === wDropId) setDropKey(null);
                              }}
                              onDrop={(e) => {
                                e.preventDefault();
                                if (dragging?.type === "widget") {
                                  onMoveWidget(
                                    dragging.viewId,
                                    dragging.groupId,
                                    dragging.widgetId,
                                    view.id,
                                    grp.id,
                                    w.id,
                                  );
                                }
                                endDrag();
                              }}
                              onDelete={() => onQuickDeleteWidget(view.id, grp.id, w.id)}
                            />
                          );
                        })}
                      </div>
                    );
                  })}

                  {standaloneList.map((sw) => {
                    const w = sw.widget;
                    return (
                      <SidebarWidgetRow
                        key={w.id}
                        widget={w}
                        viewId={view.id}
                        groupId={null}
                        indentClass="nav-item--indent-1"
                        isActive={
                          nav.kind === "standalone" &&
                          nav.viewId === view.id &&
                          nav.widgetId === w.id
                        }
                        isDragging={dragging?.type === "widget" && dragging.widgetId === w.id}
                        isDropTarget={false}
                        onSelect={() =>
                          onSelectNav({ kind: "standalone", viewId: view.id, widgetId: w.id })
                        }
                        onStartDrag={() =>
                          setDragging({
                            type: "widget",
                            viewId: view.id,
                            groupId: null,
                            widgetId: w.id,
                          })
                        }
                        onEndDrag={endDrag}
                        onDelete={() => onQuickDeleteWidget(view.id, null, w.id)}
                      />
                    );
                  })}
                </>
              )}
            </div>
          );
        })}

        <button type="button" className="nav-add-link" onClick={onAddView}>
          <Plus size={13} /> Dodaj widok
        </button>
      </div>

      <div className="settings-sidebar__footer">
        <button
          type="button"
          className="nav-add-widget-btn"
          onClick={() => {
            const targetV =
              nav.kind === "group" ||
              nav.kind === "widget" ||
              nav.kind === "standalone" ||
              nav.kind === "view"
                ? nav.viewId
                : (defaultView?.id ?? "home");
            const targetG =
              nav.kind === "group" || nav.kind === "widget"
                ? nav.groupId
                : nav.kind === "standalone" || nav.kind === "view"
                  ? null
                  : (defaultGroup?.id ?? null);
            onSelectNav({ kind: "add-widget", viewId: targetV, groupId: targetG });
          }}
        >
          <Plus size={14} /> Dodaj widżet
        </button>

        <button type="button" className="nav-edit-toggle" onClick={onToggleEditMode}>
          <span className="nav-edit-toggle__left">
            <Pencil size={13} /> Edytuj / przenieś widżety
          </span>
          <span className={`st-toggle ${config.general.editMode ? "st-toggle--on" : ""}`}>
            <span className="st-toggle__knob" />
          </span>
        </button>

        {config.general.editMode && (
          <button
            type="button"
            className="nav-revert-btn"
            onClick={onRevertEdit}
            title="Cofnij wszystkie zmiany układu wykonane od włączenia trybu edycji"
          >
            <RotateCcw size={13} /> Przywróć sprzed edycji
          </button>
        )}
      </div>
    </aside>
  );
};
