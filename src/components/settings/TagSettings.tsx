"use client";

import { useEffect, useState } from "react";

import { IoTrashOutline } from "react-icons/io5";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { isDarkColor } from "@/lib/event-colors";

import { useTaskStore } from "@/store/task";

import { Tag } from "@/types/task";

import { SettingsSection } from "./SettingsSection";

const DEFAULT_TAG_COLOR = "#64748b";

/** One tag: colour, name and delete. Saves on change / blur. */
function TagRow({ tag }: { tag: Tag }) {
  const { updateTag, deleteTag, fetchTasks } = useTaskStore();
  const [name, setName] = useState(tag.name);
  const [color, setColor] = useState(tag.color || DEFAULT_TAG_COLOR);

  useEffect(() => setName(tag.name), [tag.name]);
  useEffect(() => setColor(tag.color || DEFAULT_TAG_COLOR), [tag.color]);

  const save = async (updates: { name?: string; color?: string }) => {
    try {
      await updateTag(tag.id, updates);
      // Tasks carry their own copy of their tags: refresh so the list and
      // calendar show the new name/colour straight away
      void fetchTasks();
    } catch {
      toast.error("Couldn't save the tag (is the name already used?)");
      setName(tag.name);
      setColor(tag.color || DEFAULT_TAG_COLOR);
    }
  };

  const remove = async () => {
    if (
      !confirm(
        `Delete the tag "${tag.name}"? It's removed from every task that has it; the tasks themselves stay.`
      )
    ) {
      return;
    }
    try {
      await deleteTag(tag.id);
      void fetchTasks();
      toast.success(`Deleted "${tag.name}"`);
    } catch {
      toast.error("Couldn't delete the tag");
    }
  };

  return (
    <div className="flex items-center gap-3">
      <input
        type="color"
        aria-label={`Colour of ${tag.name}`}
        className="h-9 w-12 flex-none cursor-pointer rounded border border-input bg-background p-1"
        value={color}
        onChange={(e) => setColor(e.target.value)}
        onBlur={() => color !== tag.color && save({ color })}
      />
      <Input
        aria-label="Tag name"
        className="max-w-xs"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={() => {
          const trimmed = name.trim();
          if (!trimmed) return setName(tag.name);
          if (trimmed !== tag.name) void save({ name: trimmed });
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        }}
      />
      {/* Preview: how a task with this tag looks on the calendar */}
      <span
        className="hidden flex-none rounded px-2 py-1 text-xs font-medium sm:inline"
        style={{
          backgroundColor: color,
          color: isDarkColor(color) ? "#fff" : "#374151",
        }}
      >
        {name || tag.name}
      </span>
      <Button
        variant="ghost"
        size="icon"
        className="ml-auto flex-none text-muted-foreground hover:text-destructive"
        aria-label={`Delete ${tag.name}`}
        onClick={remove}
      >
        <IoTrashOutline className="h-4 w-4" />
      </Button>
    </div>
  );
}

export function TagSettings() {
  const { tags, fetchTags } = useTaskStore();

  useEffect(() => {
    void fetchTags();
  }, [fetchTags]);

  const sorted = [...tags].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <SettingsSection
      title="Tags"
      description="Rename tags and choose their colours. A task's first tag sets its colour on the calendar; the text turns white on dark colours. Changes save when you leave a field."
    >
      {sorted.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No tags yet. Add them from a task&apos;s card.
        </p>
      ) : (
        <div className="space-y-3">
          {sorted.map((tag) => (
            <TagRow key={tag.id} tag={tag} />
          ))}
        </div>
      )}
    </SettingsSection>
  );
}
