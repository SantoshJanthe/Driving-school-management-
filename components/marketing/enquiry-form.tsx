"use client";

import { useActionState } from "react";

import { SubmitButton } from "@/components/auth/submit-button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { submitEnquiry, type EnquiryState } from "@/lib/actions/enquiry";

const initial: EnquiryState = {};

export type EnquirySchool = { id: string; name: string };

export function EnquiryForm({
  schools,
  schoolId,
}: {
  schools: EnquirySchool[];
  schoolId?: string;
}) {
  const [state, action] = useActionState(submitEnquiry, initial);

  if (state.ok) {
    return (
      <Alert role="status">
        <AlertDescription>
          Enquiry received. The school will call you on the number you entered. This is not a
          confirmed admission.
        </AlertDescription>
      </Alert>
    );
  }

  function showSchool(event: React.MouseEvent<HTMLButtonElement>) {
    const selected = new FormData(event.currentTarget.form ?? undefined).get("school_id");
    if (typeof selected !== "string" || !selected) return;
    window.location.assign(`/?school=${encodeURIComponent(selected)}#enquire`);
  }

  return (
    <form id="enquire" action={action} className="grid gap-4">
      {state.error ? (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      ) : null}
      <div className="grid gap-1.5">
        <Label htmlFor="enquiry-name">Name</Label>
        <Input id="enquiry-name" name="full_name" required autoComplete="name" className="h-11" />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="enquiry-phone">Mobile</Label>
        <Input
          id="enquiry-phone"
          name="phone"
          required
          inputMode="tel"
          autoComplete="tel"
          className="h-11"
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="enquiry-note">Note</Label>
        <Textarea
          id="enquiry-note"
          name="message"
          rows={3}
          maxLength={1000}
          placeholder="Write your enquiry"
        />
      </div>
      <div className="flex items-end gap-3">
        {schools.length > 0 ? (
          <div className="grid min-w-0 flex-1 gap-1.5">
            <label htmlFor="school-picker" className="text-sm font-medium">
              School
            </label>
            <select
              id="school-picker"
              name="school_id"
              defaultValue={schoolId ?? schools[0]?.id}
              className="h-11 w-full min-w-0 rounded-lg border border-black/10 bg-[#fffcf7] px-2.5 text-sm"
            >
              {schools.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>
        ) : null}
        {schools.length > 0 ? (
          <button
            type="button"
            onClick={showSchool}
            className="h-11 shrink-0 rounded-lg border border-black/10 bg-white px-4 text-sm font-medium"
          >
            Show this school
          </button>
        ) : null}
        <SubmitButton pendingText="Sending…" className="w-auto shrink-0">
          Send enquiry
        </SubmitButton>
      </div>
    </form>
  );
}
