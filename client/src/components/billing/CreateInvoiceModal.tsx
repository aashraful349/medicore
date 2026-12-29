import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { FormInput, FormSelect } from '@/components/forms/FormFields';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { useAuth } from '@/hooks/useAuth';
import { createInvoiceFormSchema, type CreateInvoiceFormValues } from '@/schemas/billing.schema';
import { getApiErrorMessage } from '@/services/api-client';
import { billingService } from '@/services/billing.service';
import { branchesService } from '@/services/branches.service';
import { patientsService } from '@/services/patients.service';
import { INVOICE_ITEM_TYPE_LABELS, type InvoiceRecord } from '@/types/billing.types';

export interface CreateInvoiceModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: (invoice: InvoiceRecord) => void;
}

export function CreateInvoiceModal({ open, onClose, onSuccess }: CreateInvoiceModalProps) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);
  const [patientSearch, setPatientSearch] = useState('');

  const defaultBranchId = user?.branches[0]?.branchId ?? '';

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateInvoiceFormValues>({
    resolver: zodResolver(createInvoiceFormSchema),
    defaultValues: {
      patientId: '',
      branchId: defaultBranchId,
      currency: 'USD',
      discountAmount: '0.00',
      taxAmount: '0.00',
      notes: '',
      issueImmediately: true,
      items: [
        {
          itemType: 'CONSULTATION',
          description: '',
          quantity: 1,
          unitPrice: '0.00',
          discountAmount: '0.00',
          taxAmount: '0.00',
        },
      ],
    },
  });

  const { fields, append, remove } = useFieldArray({ control, name: 'items' });

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    reset({
      patientId: '',
      branchId: defaultBranchId,
      currency: 'USD',
      discountAmount: '0.00',
      taxAmount: '0.00',
      notes: '',
      issueImmediately: true,
      items: [
        {
          itemType: 'CONSULTATION',
          description: '',
          quantity: 1,
          unitPrice: '0.00',
          discountAmount: '0.00',
          taxAmount: '0.00',
        },
      ],
    });
  }, [open, defaultBranchId, reset]);

  const branchesQuery = useQuery({
    queryKey: ['branches-list'],
    queryFn: () => branchesService.list(),
    enabled: open,
  });

  const branchOptions = useMemo(() => {
    const all = branchesQuery.data ?? [];
    if (user?.role !== 'ADMIN' && (user?.branches.length ?? 0) > 0) {
      const allowed = new Set(user!.branches.map((b) => b.branchId));
      return all.filter((b) => allowed.has(b.id));
    }
    return all;
  }, [branchesQuery.data, user]);

  const patientsQuery = useQuery({
    queryKey: ['patients-billing-picker', patientSearch],
    queryFn: () =>
      patientsService.search({
        ...(patientSearch.trim() ? { search: patientSearch.trim() } : {}),
        limit: 50,
      }),
    enabled: open,
  });

  const mutation = useMutation({
    mutationFn: (values: CreateInvoiceFormValues) =>
      billingService.createInvoice({
        patientId: values.patientId,
        branchId: values.branchId,
        currency: values.currency,
        discountAmount: values.discountAmount,
        taxAmount: values.taxAmount,
        ...(values.notes ? { notes: values.notes } : {}),
        issueImmediately: values.issueImmediately,
        items: values.items.map((item) => ({
          itemType: item.itemType,
          description: item.description,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          discountAmount: item.discountAmount,
          taxAmount: item.taxAmount,
        })),
      }),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['billing-invoices'] });
      onSuccess?.(created);
      onClose();
    },
    onError: (err) => setServerError(getApiErrorMessage(err)),
  });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Create Invoice"
      description="Generate an itemized invoice for consultation, diagnostics, or services."
    >
      <form
        onSubmit={handleSubmit((v) => {
          setServerError(null);
          mutation.mutate(v);
        })}
        className="max-h-[75vh] space-y-4 overflow-y-auto pr-1"
      >
        {serverError && (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700"
          >
            {serverError}
          </div>
        )}

        <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
          <FormInput
            label="Search Patient"
            placeholder="Filter patients by name, phone, or ID..."
            value={patientSearch}
            onChange={(e) => setPatientSearch(e.target.value)}
          />
          <FormSelect
            label="Patient"
            error={errors.patientId?.message}
            options={[
              { label: 'Select a patient...', value: '' },
              ...(patientsQuery.data?.data ?? []).map((p) => ({
                label: `${p.firstName} ${p.lastName} (${p.patientCode})`,
                value: p.id,
              })),
            ]}
            {...register('patientId')}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormSelect
            label="Branch"
            error={errors.branchId?.message}
            options={[
              { label: 'Select a branch...', value: '' },
              ...branchOptions.map((b) => ({
                label: `${b.name} (${b.code})`,
                value: b.id,
              })),
            ]}
            {...register('branchId')}
          />

          <FormInput
            label="Currency"
            placeholder="USD"
            error={errors.currency?.message}
            {...register('currency')}
          />
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-800">Line Items</span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              leftIcon={<Plus className="h-3.5 w-3.5" />}
              onClick={() =>
                append({
                  itemType: 'SERVICE_FEE',
                  description: '',
                  quantity: 1,
                  unitPrice: '0.00',
                  discountAmount: '0.00',
                  taxAmount: '0.00',
                })
              }
            >
              Add line
            </Button>
          </div>

          {fields.map((field, index) => (
            <div key={field.id} className="space-y-3 rounded-lg border border-slate-200 p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">Item #{index + 1}</span>
                {fields.length > 1 && (
                  <button
                    type="button"
                    onClick={() => remove(index)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 hover:text-rose-800"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <FormSelect
                  label="Type"
                  error={errors.items?.[index]?.itemType?.message}
                  options={Object.entries(INVOICE_ITEM_TYPE_LABELS).map(([value, label]) => ({
                    value,
                    label,
                  }))}
                  {...register(`items.${index}.itemType`)}
                />
                <FormInput
                  label="Description"
                  placeholder="e.g. Cardiology Consultation"
                  error={errors.items?.[index]?.description?.message}
                  {...register(`items.${index}.description`)}
                />
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <FormInput
                  label="Qty"
                  type="number"
                  min={1}
                  error={errors.items?.[index]?.quantity?.message}
                  {...register(`items.${index}.quantity`)}
                />
                <FormInput
                  label="Unit Price"
                  placeholder="100.00"
                  error={errors.items?.[index]?.unitPrice?.message}
                  {...register(`items.${index}.unitPrice`)}
                />
                <FormInput
                  label="Discount"
                  placeholder="0.00"
                  error={errors.items?.[index]?.discountAmount?.message}
                  {...register(`items.${index}.discountAmount`)}
                />
                <FormInput
                  label="Tax"
                  placeholder="0.00"
                  error={errors.items?.[index]?.taxAmount?.message}
                  {...register(`items.${index}.taxAmount`)}
                />
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormInput
            label="Invoice Discount"
            placeholder="0.00"
            error={errors.discountAmount?.message}
            {...register('discountAmount')}
          />
          <FormInput
            label="Invoice Tax"
            placeholder="0.00"
            error={errors.taxAmount?.message}
            {...register('taxAmount')}
          />
        </div>

        <FormInput
          label="Notes (Optional)"
          placeholder="Billing instructions or reference notes"
          error={errors.notes?.message}
          {...register('notes')}
        />

        <label className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-700">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
            {...register('issueImmediately')}
          />
          Issue invoice immediately upon creation
        </label>

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting || mutation.isPending}>
            Create invoice
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
