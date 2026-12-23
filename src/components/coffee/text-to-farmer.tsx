import { MessageSquare } from "lucide-react";
import { ShareTextButton } from "@/components/galmee/share-text-button";

/** The same words as on the paper, sent by the clerk's own phone: as an SMS to the farmer, or through any app that shares text. */
export function TextToFarmer({ phone, text, lang, smsLabel, shareLabel }: { phone: string | null; text: string; lang: string; smsLabel: string; shareLabel: string }) {
  return (
    <div className="flex flex-wrap items-center gap-x-5 print:hidden">
      {phone ? (
        <a href={`sms:${phone}?body=${encodeURIComponent(text)}`} className="inline-flex min-h-12 items-center gap-1.5 text-sm underline underline-offset-4">
          <MessageSquare className="size-4" aria-hidden />
          {smsLabel}
        </a>
      ) : null}
      <ShareTextButton lang={lang} label={shareLabel} text={text} />
    </div>
  );
}
