"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Loader2, Plus, Pencil, Trash2, ExternalLink, X } from "lucide-react";

export interface PortfolioItem {
  id: string;
  title: string;
  description: string | null;
  image_url: string | null;
  project_url: string | null;
  skills_used: string[] | null;
  is_featured: boolean | null;
}

export function PortfolioSection({
  userId,
  initialItems,
}: {
  userId: string;
  initialItems: PortfolioItem[];
}) {
  const [items, setItems] = useState(initialItems);
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [projectUrl, setProjectUrl] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function resetForm() {
    setTitle("");
    setDescription("");
    setProjectUrl("");
    setImageUrl("");
    setEditingId(null);
    setOpen(false);
    setError(null);
  }

  function startEdit(item: PortfolioItem) {
    setEditingId(item.id);
    setTitle(item.title);
    setDescription(item.description || "");
    setProjectUrl(item.project_url || "");
    setImageUrl(item.image_url || "");
    setOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    setError(null);

    const supabase = createClient();
    const payload = {
      profile_id: userId,
      title: title.trim(),
      description: description.trim() || null,
      project_url: projectUrl.trim() || null,
      image_url: imageUrl.trim() || null,
    };

    if (editingId) {
      const { data, error: err } = await supabase
        .from("portfolio_items")
        .update(payload)
        .eq("id", editingId)
        .eq("profile_id", userId)
        .select("*")
        .single();

      if (err) {
        setError(err.message);
        setSaving(false);
        return;
      }
      setItems((prev) => prev.map((i) => (i.id === editingId ? data : i)));
    } else {
      const { data, error: err } = await supabase
        .from("portfolio_items")
        .insert(payload)
        .select("*")
        .single();

      if (err) {
        setError(err.message);
        setSaving(false);
        return;
      }
      setItems((prev) => [data, ...prev]);
    }

    setSaving(false);
    resetForm();
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this portfolio item?")) return;
    const supabase = createClient();
    const { error: err } = await supabase
      .from("portfolio_items")
      .delete()
      .eq("id", id)
      .eq("profile_id", userId);

    if (err) {
      alert(err.message);
      return;
    }
    setItems((prev) => prev.filter((i) => i.id !== id));
  }

  return (
    <section className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">Portfolio</h2>
          <p className="mt-1 text-sm text-gray-500">Showcase your best work on your public profile.</p>
        </div>
        {!open && (
          <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" />
            Add
          </Button>
        )}
      </div>

      {open && (
        <form onSubmit={handleSave} className="mt-4 space-y-3 rounded-lg border border-gray-100 bg-gray-50 p-4">
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div>
            <label className="block text-sm font-medium text-gray-700">Title</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
              placeholder="SaaS Analytics Dashboard"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
              placeholder="What you built and the outcome..."
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-gray-700">Project URL</label>
              <input
                type="url"
                value={projectUrl}
                onChange={(e) => setProjectUrl(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
                placeholder="https://..."
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Image URL</label>
              <input
                type="url"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
                placeholder="https://..."
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={resetForm}>
              <X className="h-4 w-4" />
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editingId ? "Update" : "Add item"}
            </Button>
          </div>
        </form>
      )}

      <div className="mt-4 space-y-3">
        {items.length === 0 && !open && (
          <p className="text-sm text-gray-500">No portfolio items yet.</p>
        )}
        {items.map((item) => (
          <div
            key={item.id}
            className="flex items-start justify-between gap-3 rounded-lg border border-gray-100 p-3"
          >
            <div className="min-w-0 flex-1">
              <p className="font-medium text-gray-900">{item.title}</p>
              {item.description && (
                <p className="mt-0.5 line-clamp-2 text-sm text-gray-500">{item.description}</p>
              )}
              {item.project_url && (
                <a
                  href={item.project_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-flex items-center gap-1 text-xs text-brand hover:underline"
                >
                  <ExternalLink className="h-3 w-3" />
                  View project
                </a>
              )}
            </div>
            <div className="flex shrink-0 gap-1">
              <button
                type="button"
                onClick={() => startEdit(item)}
                className="rounded-lg p-2 text-gray-400 hover:bg-gray-50 hover:text-brand"
              >
                <Pencil className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => handleDelete(item.id)}
                className="rounded-lg p-2 text-gray-400 hover:bg-red-50 hover:text-red-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}