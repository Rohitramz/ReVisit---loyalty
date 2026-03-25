"use client"

import { X } from "lucide-react"
import { useEffect, useState } from "react"

export type RewardFormValues = {
  name: string
  pointsCost: number
  description: string
  isActive: boolean
}

type Props = {
  open: boolean
  mode: "create" | "edit"
  initial?: Partial<RewardFormValues> | null
  saving: boolean
  error: string
  onClose: () => void
  onSubmit: (values: RewardFormValues) => Promise<void>
}

const empty: RewardFormValues = {
  name: "",
  pointsCost: 100,
  description: "",
  isActive: true,
}

export function RewardFormModal({ open, mode, initial, saving, error, onClose, onSubmit }: Props) {
  const [form, setForm] = useState<RewardFormValues>(empty)
  const [localError, setLocalError] = useState("")

  useEffect(() => {
    if (!open) return
    setLocalError("")
    if (mode === "edit" && initial) {
      setForm({
        name: initial.name ?? "",
        pointsCost: typeof initial.pointsCost === "number" ? initial.pointsCost : 100,
        description: initial.description ?? "",
        isActive: initial.isActive !== false,
      })
    } else {
      setForm(empty)
    }
  }, [open, mode, initial])

  if (!open) return null

  const validate = (): boolean => {
    if (!form.name.trim()) {
      setLocalError("Name is required.")
      return false
    }
    if (!Number.isFinite(form.pointsCost) || !Number.isInteger(form.pointsCost) || form.pointsCost <= 0) {
      setLocalError("Points cost must be a positive whole number.")
      return false
    }
    if (form.description.length > 2000) {
      setLocalError("Description must be at most 2000 characters.")
      return false
    }
    setLocalError("")
    return true
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return
    await onSubmit({
      ...form,
      name: form.name.trim(),
      description: form.description.trim(),
    })
  }

  const displayError = localError || error

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <button
        type="button"
        className="absolute inset-0 bg-gray-900/40 backdrop-blur-sm"
        aria-label="Close"
        onClick={saving ? undefined : onClose}
      />
      <div className="relative w-full max-w-md rounded-3xl bg-white p-6 shadow-[0_20px_50px_rgb(0,0,0,0.12)] border border-gray-100 animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-start justify-between mb-6">
          <div>
            <h2 className="text-xl font-black text-gray-900 tracking-tight">
              {mode === "create" ? "Create reward" : "Edit reward"}
            </h2>
            <p className="text-sm text-gray-500 font-medium mt-1">
              {mode === "create" ? "Customers redeem with points from their wallet." : "Changes apply on save."}
            </p>
          </div>
          <button
            type="button"
            onClick={saving ? undefined : onClose}
            className="p-2 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-50 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {displayError && (
            <p className="text-red-600 text-sm font-bold bg-red-50 p-3 rounded-xl border border-red-100">{displayError}</p>
          )}

          <div>
            <label className="block text-xs font-black text-gray-400 uppercase tracking-wider mb-2">Name</label>
            <input
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
              placeholder="e.g. Free coffee"
              disabled={saving}
            />
          </div>

          <div>
            <label className="block text-xs font-black text-gray-400 uppercase tracking-wider mb-2">Points cost</label>
            <input
              type="number"
              min={1}
              step={1}
              value={form.pointsCost}
              onChange={(e) => setForm((f) => ({ ...f, pointsCost: parseInt(e.target.value, 10) || 0 }))}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
              disabled={saving}
            />
          </div>

          <div>
            <label className="block text-xs font-black text-gray-400 uppercase tracking-wider mb-2">Description (optional)</label>
            <textarea
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm font-medium text-gray-900 min-h-[88px] focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
              placeholder="Shown on the customer wallet"
              disabled={saving}
            />
            <p className="text-[11px] text-gray-400 font-medium mt-1">{form.description.length} / 2000</p>
          </div>

          <label className="flex items-center gap-3 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
              className="w-4 h-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
              disabled={saving}
            />
            <span className="text-sm font-bold text-gray-800">Reward is active (visible in wallet)</span>
          </label>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="flex-1 py-3 rounded-xl border border-gray-200 font-bold text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button type="submit" disabled={saving} className="flex-1 btn-primary rounded-xl py-3 disabled:opacity-50">
              {saving ? "Saving…" : mode === "create" ? "Create reward" : "Save changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
