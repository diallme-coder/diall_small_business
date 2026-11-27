"use client";

import { deleteCustomer } from "@/app/actions/customers";
import { ActionNotice, useActionRunner } from "@/components/forms/action-runner";
import { Button } from "@/components/ui";

export function DeleteCustomerForm({ id, name }: { id: string; name: string }) {
  const { pending, result, run } = useActionRunner(deleteCustomer);

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (!window.confirm(`Delete ${name}? They will no longer appear in customer lists.`)) return;
        run(new FormData(event.currentTarget));
      }}
    >
      <input type="hidden" name="id" value={id} />
      <ActionNotice result={result} />
      <Button type="submit" variant="danger" disabled={pending}>{pending ? "Deleting..." : "Delete customer"}</Button>
    </form>
  );
}
