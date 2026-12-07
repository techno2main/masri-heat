import * as React from "react";

export const NativeInput = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ id, name, ...props }, ref) => {
    const generated = React.useId();
    return <input ref={ref} id={id ?? generated} name={name ?? generated} {...props} />;
  },
);
NativeInput.displayName = "NativeInput";

export const NativeTextarea = React.forwardRef<
  HTMLTextAreaElement,
  React.ComponentProps<"textarea">
>(({ id, name, ...props }, ref) => {
  const generated = React.useId();
  return <textarea ref={ref} id={id ?? generated} name={name ?? generated} {...props} />;
});
NativeTextarea.displayName = "NativeTextarea";

export const NativeSelect = React.forwardRef<HTMLSelectElement, React.ComponentProps<"select">>(
  ({ id, name, ...props }, ref) => {
    const generated = React.useId();
    return <select ref={ref} id={id ?? generated} name={name ?? generated} {...props} />;
  },
);
NativeSelect.displayName = "NativeSelect";
