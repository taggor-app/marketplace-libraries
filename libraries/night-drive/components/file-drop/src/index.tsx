/**
 * File drop (`nd-file-drop`): a field that takes files, dropped on it or chosen from the device.
 *
 * - a real `<input type="file">` behind a drop zone, so the keyboard, the device's own picker
 *   and assistive technology all work; the zone lifts and takes the accent while a file hovers
 *   over it;
 * - each file shows with its size and a control to remove it, and comes in with a spring;
 * - a file of the wrong type, too large or one too many is left out, and the field says which
 *   and why;
 * - a form field: inside a `<form>` it submits its files under the element's `name`, as an
 *   `<input type="file">` does, and with `required` an empty field holds the form back;
 * - the `change` event hands the page the files themselves, ready to upload or preview without a
 *   form, with how many there are and their total size;
 * - built from other Night Drive components: `nd-icon-button` (remove a file).
 */
import { defineTaggorComponent, prop, useHost } from "@taggor/component";
import { useRef, useState } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { on } from "../../../shared/events";
import {
  describedBy,
  DISABLED_PROP,
  ERROR_PROP,
  FieldMessage,
  HINT_PROP,
  useFieldCheck,
} from "../../../shared/fields";
import { surfaceStyles } from "../../../shared/surfaces";
import { Icon, iconStyles } from "../../../shared/icons";
import { useSeen } from "../../../shared/motion";
import { EXPORT_PARTS } from "../../../shared/parts";
import { givenText } from "../../../shared/text";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { textsProp, useTexts } from "../../../shared/wording";

import { admit, formatBytes } from "./files";
import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };

export default defineTaggorComponent({
  name: "nd-file-drop",
  tag: "nd-file-drop",
  title: "File drop",
  description:
    "A field that takes files, dropped on it or chosen from the device: the zone lifts under a file, each file lists with its size, and it submits with its form.",
  props: {
    label: prop.string({ maxLength: 80, description: "The field's label." }),
    hint: HINT_PROP,
    accept: prop.string({
      maxLength: 200,
      description:
        "The file types taken, as the accept attribute of an input: .pdf, image/png, image/*, separated by commas.",
    }),
    maxFiles: prop.number({
      integer: true,
      min: 1,
      max: 20,
      default: 1,
      description: "The most files the field holds; above 1 the visitor may add several.",
    }),
    maxSize: prop.number({
      min: 0,
      max: 5000,
      default: 10,
      description: "The most one file weighs, in megabytes; 0 sets no limit.",
    }),
    required: prop.boolean({ description: "A file must be added to send its form." }),
    error: ERROR_PROP,
    disabled: DISABLED_PROP,
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  events: {
    change: {
      description:
        "The files of the field changed: the files themselves (to upload or preview), how many there are and their total size in bytes.",
      detail: {
        type: "object",
        fields: {
          files: { type: "array", items: { type: "file" }, maxItems: 20 },
          count: { type: "number", integer: true, min: 0, max: 20 },
          size: { type: "number", min: 0 },
        },
        required: ["files", "count", "size"],
      },
      composed: false,
    },
  },
  parts: {
    label: { description: "The label." },
    zone: { description: "The drop zone." },
    file: { description: "Each file of the list." },
  },
  cssVars: { ...ND_CSS_VARS },
  formAssociated: true,
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    surfaceStyles,
    iconStyles,
    css`
      .root {
        display: grid;
        gap: 6px;
        width: 100%;
      }
      .cap {
        font-weight: 600;
      }
      .zone {
        position: relative;
        display: grid;
        justify-items: center;
        gap: 6px;
        padding: 22px 16px;
        text-align: center;
        border-radius: var(--g-r2);
        background-color: var(--g-fill);
        box-shadow: inset 0 0 0 1px var(--g-line);
        outline: 1.5px dashed var(--g-ink3);
        outline-offset: -7px;
        cursor: pointer;
        transition:
          background-color 0.2s linear,
          outline-color 0.2s linear,
          transform 0.6s var(--g-spring);
      }
      .zone:hover {
        outline-color: var(--g-ink2);
      }
      .zone.over {
        background-color: var(--g-a-soft);
        outline-color: var(--g-a-text);
        transform: scale(1.015);
      }
      .zone:focus-within {
        outline: 2px solid var(--g-a-text);
        outline-offset: -7px;
      }
      .zone.bad {
        outline-color: var(--g-bad);
      }
      .off .zone {
        cursor: not-allowed;
      }
      /* The real input covers the zone, unseen: a press anywhere opens the device's picker. */
      .input {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        opacity: 0;
        cursor: inherit;
      }
      .tray {
        display: grid;
        place-items: center;
        width: 40px;
        height: 40px;
        font-size: 20px;
        color: var(--g-a-text);
        border-radius: 50%;
        background-color: var(--g-a-soft);
        transition: transform 0.6s var(--g-spring);
      }
      .zone:hover .tray,
      .zone.over .tray {
        transform: translateY(-3px);
      }
      .ask {
        margin: 0;
        font-size: 15px;
        line-height: 1.45;
        color: var(--g-ink2);
      }
      .ask b {
        font-weight: 650;
        color: var(--g-a-text);
        text-decoration: underline;
        text-decoration-thickness: 1.5px;
        text-underline-offset: 3px;
      }
      .fine {
        margin: 0;
        font-size: 13px;
        color: var(--g-ink3);
      }
      .list {
        display: grid;
        gap: 6px;
        margin: 2px 0 0;
        padding: 0;
        list-style: none;
      }
      .file {
        display: flex;
        align-items: center;
        gap: 10px;
        padding-block: 6px;
        padding-inline: 12px 6px;
        border-radius: var(--g-r3);
        background-color: var(--g-fill);
        box-shadow: inset 0 0 0 1px var(--g-line);
        animation: in 0.5s var(--g-spring);
      }
      @keyframes in {
        from {
          opacity: 0;
          transform: translateY(-8px) scale(0.97);
        }
      }
      .name {
        flex: 1 1 auto;
        min-width: 0;
        overflow: hidden;
        font-size: 14px;
        font-weight: 600;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .size {
        flex: none;
        font-size: 13px;
        font-variant-numeric: tabular-nums;
        color: var(--g-ink2);
      }
    `,
  ],
  render: (props, context) => {
    const { t, locale } = useTexts(context, props.texts, en);
    const { part, emit } = context;
    const { element } = useHost();
    const root = useRef<HTMLDivElement>(null);
    const input = useRef<HTMLInputElement>(null);
    const seen = useSeen(root);
    const [files, setFiles] = useState<readonly File[]>([]);
    const [over, setOver] = useState(false);
    // The last file left out, in words; the next change of the files takes it away.
    const [refusal, setRefusal] = useState<string | undefined>(undefined);
    const [touched, setTouched] = useState(false);

    const many = props.maxFiles > 1;
    const maxBytes = props.maxSize * 1_000_000;
    // One file submits as itself; several go under the element's name, as a file input sends them.
    const value = (): File | FormData | null => {
      const [only] = files;
      if (only === undefined) return null;
      if (!many) return only;
      const data = new FormData();
      for (const file of files) data.append(element.getAttribute("name") ?? "files", file);
      return data;
    };
    const { disabled, error } = useFieldCheck({
      value: value(),
      anchor: input,
      given: props.error,
      missing: props.required && files.length === 0,
      shown: touched,
      required: t("required"),
      disabled: props.disabled,
      extra: refusal,
    });
    const hint = givenText(props.hint);

    const hold = (next: readonly File[]) => {
      setFiles(next);
      emit("change", {
        files: [...next],
        count: next.length,
        size: next.reduce((sum, file) => sum + file.size, 0),
      });
    };
    const offer = (offered: readonly File[]) => {
      if (disabled || offered.length === 0) return;
      const { files: next, refused } = admit(files, offered, {
        accept: props.accept,
        maxBytes,
        maxFiles: props.maxFiles,
      });
      setTouched(true);
      setRefusal(
        refused === undefined
          ? undefined
          : refused.why === "tooMany"
            ? t("tooMany", { count: props.maxFiles })
            : t(refused.why, { name: refused.file.name, size: formatBytes(locale, maxBytes) }),
      );
      if (next.length !== files.length || next.some((file, at) => file !== files[at])) hold(next);
    };

    return (
      <div class={rootClass(props.theme, seen, "root", disabled && "nd-off off")} ref={root}>
        <span class="nd-cap cap" id="label" part={part("label")}>
          {givenText(props.label)}
        </span>
        <div
          class={cx("zone", over && "over", error !== undefined && "bad")}
          part={part("zone")}
          onDragOver={(event) => {
            if (disabled) return;
            event.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => {
            setOver(false);
          }}
          onDrop={(event) => {
            event.preventDefault();
            setOver(false);
            offer(Array.from(event.dataTransfer?.files ?? []));
          }}
        >
          <span class="tray" aria-hidden="true">
            <Icon name="upload" />
          </span>
          <p class="ask" id="ask">
            {t(many ? "dropMany" : "drop")} <b>{t("browse")}</b>
          </p>
          {maxBytes === 0 ? null : (
            <p class="fine" id="fine">
              {t("limit", { size: formatBytes(locale, maxBytes) })}
            </p>
          )}
          <input
            class="input"
            ref={input}
            type="file"
            accept={givenText(props.accept)}
            multiple={many}
            aria-labelledby="label ask"
            aria-describedby={describedBy(error, hint, maxBytes === 0 ? undefined : "fine")}
            aria-required={props.required ? "true" : undefined}
            aria-invalid={error === undefined ? undefined : "true"}
            disabled={disabled}
            onChange={(event) => {
              offer(Array.from(event.currentTarget.files ?? []));
              // The input holds nothing itself, so the same file can be chosen again.
              event.currentTarget.value = "";
            }}
            onBlur={() => {
              setTouched(true);
            }}
          />
        </div>
        {files.length === 0 ? null : (
          <ul class="list">
            {files.map((file, at) => (
              <li
                class="file"
                part={part("file")}
                key={`${file.name}:${String(file.size)}:${String(at)}`}
              >
                <span class="name">{file.name}</span>
                <span class="size">{formatBytes(locale, file.size)}</span>
                <nd-icon-button
                  exportparts={EXPORT_PARTS["nd-icon-button"]}
                  size="sm"
                  icon="close"
                  label={t("remove", { name: file.name })}
                  disabled={disabled}
                  locale={locale}
                  {...on("nd-icon-button:press", () => {
                    setRefusal(undefined);
                    hold(files.filter((_, other) => other !== at));
                  })}
                >
                  {t("remove", { name: file.name })}
                </nd-icon-button>
              </li>
            ))}
          </ul>
        )}
        <FieldMessage error={error} hint={hint} />
        <span class="nd-sr" role="status">
          {files.length === 0 ? "" : t("chosen", { count: files.length })}
        </span>
      </div>
    );
  },
});
