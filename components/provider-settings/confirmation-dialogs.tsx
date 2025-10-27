'use client';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

interface DeleteProviderAlertProps {
  open: boolean;
  providerName: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function DeleteProviderAlert({
  open,
  providerName,
  onConfirm,
  onCancel,
}: DeleteProviderAlertProps) {
  return (
    <AlertDialog open={open} onOpenChange={(open) => !open && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete Provider?</AlertDialogTitle>
          <AlertDialogDescription>
            Are you sure you want to delete &quot;{providerName}&quot;?
            Agents configured with this provider will need to be updated.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={onConfirm}
            className="bg-destructive hover:bg-destructive/90"
          >
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

interface ClearKeyAlertProps {
  open: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ClearKeyAlert({ open, onConfirm, onCancel }: ClearKeyAlertProps) {
  return (
    <AlertDialog open={open} onOpenChange={(open) => !open && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove API Key?</AlertDialogTitle>
          <AlertDialogDescription>
            Are you sure you want to remove the stored API key for this provider?
            You will need to set it again to use this provider.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>Remove</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

