import { forwardRef } from "react";

export const Button = forwardRef(function Button({
  children,
  className = "",
  size = "medium",
  variant = "secondary",
  type = "button",
  ...props
}, ref) {
  return (
    <button
      className={`button button-${variant} button-${size} ${className}`.trim()}
      ref={ref}
      type={type}
      {...props}
    >
      {children}
    </button>
  );
});
