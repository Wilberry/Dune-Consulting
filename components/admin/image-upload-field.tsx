"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";

const supportedTypes = ["image/jpeg", "image/png", "image/webp", "image/avif"];

export function ImageUploadField({
  name,
  label,
  id,
  className,
}: {
  name: string;
  label: string;
  id?: string;
  className: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string>();
  const [error, setError] = useState("");

  useEffect(() => {
    if (preview) return () => URL.revokeObjectURL(preview);
  }, [preview]);

  useEffect(() => {
    const form = input.current?.form;
    const reset = () => {
      setPreview(undefined);
      setError("");
    };
    form?.addEventListener("reset", reset);
    return () => form?.removeEventListener("reset", reset);
  }, []);

  return (
    <>
      <input
        ref={input}
        id={id}
        aria-label={label}
        name={name}
        type="file"
        accept={supportedTypes.join(",")}
        className={className}
        onChange={({ currentTarget }) => {
          const selected = currentTarget.files?.[0] ?? null;
          const message =
            selected && selected.size > 3 * 1024 * 1024
              ? "Choose an image that is 3 MiB or smaller."
              : selected && !supportedTypes.includes(selected.type)
                ? "Choose a JPEG, PNG, WebP or AVIF image."
                : "";
          setError(message);
          currentTarget.setCustomValidity(message);
          setPreview(
            !message && selected ? URL.createObjectURL(selected) : undefined,
          );
        }}
      />
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      )}
      {(preview || error) && (
        <button
          type="button"
          className="mt-2 text-sm underline"
          onClick={() => {
            if (input.current) {
              input.current.value = "";
              input.current.setCustomValidity("");
            }
            setPreview(undefined);
            setError("");
          }}
        >
          Clear selected image
        </button>
      )}
      {preview && (
        <Image
          src={preview}
          alt={`Selected ${label.toLowerCase()}`}
          width={128}
          height={96}
          unoptimized
          className="mt-2 h-24 w-auto rounded object-contain"
        />
      )}
    </>
  );
}
