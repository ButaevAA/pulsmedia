"use client";

import { Icon } from "@/components/Icon";
import { notify } from "@/lib/toast";

export type CardLabels = {
  telegramShare: string;
  linkedinLabel: string;
  publicationLink: string;
};

export type Labels = {
  share: string;
  shareLabel: string;
  copy: string;
  copyLabel: string;
  copiedToast: string;
  instagramLabel: string;
  instagramToast: string;
  telegramLabel: string;
};

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function useShare(url: string, title: string, labels: Labels) {
  const tg = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title)}`;
  const li = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`;
  const onCopy = async () => {
    if (await copy(url)) notify(labels.copiedToast);
  };
  // Instagram havola orqali ulashishni qo‘llamaydi: sarlavha va havola nusxalanadi.
  const onInstagram = async () => {
    if (await copy(`${title}\n\n${url}\n\n@pulsnotes`))
      notify(labels.instagramToast);
  };
  return { tg, li, onCopy, onInstagram };
}

type Share = ReturnType<typeof useShare>;

/** V26 matnli ulashish tugmalari (sharebar va kartadagi oyna uchun umumiy). */
function TextLinks({
  id,
  s,
  labels,
  telegramText,
}: {
  id: string;
  s: Share;
  labels: Labels;
  telegramText: string;
}) {
  return (
    <>
      <button
        type="button"
        data-action="instagram"
        data-id={id}
        onClick={s.onInstagram}
      >
        <Icon name="instagram" />
        Instagram
      </button>
      <a
        href={s.tg}
        target="_blank"
        rel="noopener noreferrer"
        data-share="telegram"
        data-id={id}
      >
        <Icon name="send" />
        {telegramText}
      </a>
      <a
        href={s.li}
        target="_blank"
        rel="noopener noreferrer"
        data-share="linkedin"
        data-id={id}
      >
        <Icon name="linkedin" />
        LinkedIn
      </a>
      <button type="button" data-action="copy" data-id={id} onClick={s.onCopy}>
        <Icon name="link" />
        {labels.copy}
      </button>
    </>
  );
}

/** V26 p17SocialLinks: mobil ikonka qatori. */
function SocialRow({
  id,
  s,
  labels,
  linkedinLabel,
}: {
  id: string;
  s: Share;
  labels: Labels;
  linkedinLabel: string;
}) {
  const onInstagram = s.onInstagram;
  const onCopy = s.onCopy;
  const tg = s.tg;
  const li = s.li;
  return (
    <span
      className="p17-social-row"
      role="group"
      aria-label={labels.shareLabel}
    >
      <button
        type="button"
        className="p17-share-icon p17-share-instagram"
        data-action="instagram"
        data-id={id}
        aria-label={labels.instagramLabel}
        title={labels.instagramLabel}
        onClick={onInstagram}
      >
        <Icon name="instagram" />
      </button>
      <a
        className="p17-share-icon p17-share-telegram"
        href={tg}
        target="_blank"
        rel="noopener noreferrer"
        data-share="telegram"
        data-id={id}
        aria-label={labels.telegramLabel}
        title={labels.telegramLabel}
      >
        <Icon name="send" />
      </a>
      <a
        className="p17-share-icon p17-share-linkedin"
        href={li}
        target="_blank"
        rel="noopener noreferrer"
        data-share="linkedin"
        data-id={id}
        aria-label={linkedinLabel}
        title={linkedinLabel}
      >
        <Icon name="linkedin" />
      </a>
      <button
        type="button"
        className="p17-share-icon p17-share-copy"
        data-action="copy"
        data-id={id}
        aria-label={labels.copyLabel}
        title={labels.copyLabel}
        onClick={onCopy}
      >
        <Icon name="link" />
      </button>
    </span>
  );
}

/** V26 .v5-sharebar: matnli tugmalar + p17 ikonka qatori (mobil). */
export function ShareBar({
  id,
  url,
  title,
  labels,
}: {
  id: string;
  url: string;
  title: string;
  labels: Labels;
}) {
  const s = useShare(url, title, labels);
  return (
    <div className="v5-sharebar" aria-label={labels.shareLabel}>
      <span>{labels.share}</span>
      <TextLinks id={id} s={s} labels={labels} telegramText="Telegram" />
      <SocialRow id={id} s={s} labels={labels} linkedinLabel="LinkedIn" />
    </div>
  );
}

/** V26 compactShare(a, true): kartadagi “Ulashish” oynasi + ikonka qatori. */
export function CardShare({
  id,
  url,
  title,
  labels,
  end = true,
}: {
  id: string;
  url: string;
  title: string;
  labels: Labels & CardLabels;
  /** V26: kartalarda oyna o‘ngga tekislanadi (v5-card-share-end); bosh material va qisqa xabarlarda yo‘q. */
  end?: boolean;
}) {
  const s = useShare(url, title, labels);
  return (
    <>
      <details className={end ? "v5-card-share v5-card-share-end" : "v5-card-share"}>
        <summary>
          <Icon name="share-2" />
          {labels.share}
        </summary>
        <div className="v5-share-pop">
          <TextLinks
            id={id}
            s={s}
            labels={labels}
            telegramText={labels.telegramShare}
          />
          <span className="v5-tiny" style={{ padding: "5px 8px" }}>
            {labels.publicationLink}
          </span>
        </div>
      </details>
      <SocialRow
        id={id}
        s={s}
        labels={labels}
        linkedinLabel={labels.linkedinLabel}
      />
    </>
  );
}
