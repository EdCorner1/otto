import * as React from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from './cn'

const baseControlClasses =
  'w-full min-w-0 rounded-xl border bg-surface text-sm text-ink placeholder:text-muted/65 transition-all duration-150 focus:outline-none focus:ring-4 disabled:cursor-not-allowed disabled:bg-canvas disabled:opacity-60'

const stateClasses = (hasError: boolean) =>
  hasError
    ? 'border-red-400 focus:border-red-500 focus:ring-red-500/15'
    : 'border-border hover:border-ink/25 focus:border-ink focus:ring-accent/30'

export interface LabelProps
  extends React.LabelHTMLAttributes<HTMLLabelElement> {
  required?: boolean
  hint?: string
}

export const Label = React.forwardRef<HTMLLabelElement, LabelProps>(
  ({ className, required, hint, children, ...props }, ref) => {
    return (
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <label
          ref={ref}
          className={cn(
            'block text-xs font-semibold tracking-wide text-ink',
            className
          )}
          {...props}
        >
          {children}
          {required ? (
            <span className="ml-0.5 text-red-500" aria-hidden="true">
              *
            </span>
          ) : null}
        </label>
        {hint ? <span className="text-xs text-muted">{hint}</span> : null}
      </div>
    )
  }
)
Label.displayName = 'Label'

export interface FieldErrorProps
  extends React.HTMLAttributes<HTMLParagraphElement> {
  message?: string | null
}

export const FieldError = React.forwardRef<
  HTMLParagraphElement,
  FieldErrorProps
>(({ className, message, children, ...props }, ref) => {
  const content = message ?? children
  if (!content) return null

  return (
    <p
      ref={ref}
      role="alert"
      className={cn('mt-1.5 text-xs font-medium text-red-600', className)}
      {...props}
    >
      {content}
    </p>
  )
})
FieldError.displayName = 'FieldError'

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: boolean | string | null
  leftIcon?: React.ReactNode
  rightIcon?: React.ReactNode
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, error, leftIcon, rightIcon, ...props }, ref) => {
    const hasError = Boolean(error)

    if (leftIcon || rightIcon) {
      return (
        <div className="relative flex items-center">
          {leftIcon ? (
            <span
              className="pointer-events-none absolute left-3.5 inline-flex items-center text-muted"
              aria-hidden="true"
            >
              {leftIcon}
            </span>
          ) : null}
          <input
            ref={ref}
            aria-invalid={hasError || undefined}
            className={cn(
              baseControlClasses,
              stateClasses(hasError),
              'h-11 px-3.5',
              leftIcon ? 'pl-10' : undefined,
              rightIcon ? 'pr-10' : undefined,
              className
            )}
            {...props}
          />
          {rightIcon ? (
            <span
              className="pointer-events-none absolute right-3.5 inline-flex items-center text-muted"
              aria-hidden="true"
            >
              {rightIcon}
            </span>
          ) : null}
        </div>
      )
    }

    return (
      <input
        ref={ref}
        aria-invalid={hasError || undefined}
        className={cn(
          baseControlClasses,
          stateClasses(hasError),
          'h-11 px-3.5',
          className
        )}
        {...props}
      />
    )
  }
)
Input.displayName = 'Input'

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: boolean | string | null
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, error, ...props }, ref) => {
    const hasError = Boolean(error)

    return (
      <textarea
        ref={ref}
        aria-invalid={hasError || undefined}
        className={cn(
          baseControlClasses,
          stateClasses(hasError),
          'min-h-[104px] px-3.5 py-3 leading-relaxed resize-y',
          className
        )}
        {...props}
      />
    )
  }
)
Textarea.displayName = 'Textarea'

export interface SelectOption {
  value: string
  label: string
  disabled?: boolean
}

export interface SelectProps
  extends React.SelectHTMLAttributes<HTMLSelectElement> {
  error?: boolean | string | null
  options?: SelectOption[]
  placeholder?: string
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, error, options, placeholder, children, ...props }, ref) => {
    const hasError = Boolean(error)

    return (
      <div className="relative">
        <select
          ref={ref}
          aria-invalid={hasError || undefined}
          className={cn(
            baseControlClasses,
            stateClasses(hasError),
            'h-11 appearance-none [-webkit-appearance:none] [-moz-appearance:none] pl-3.5 pr-10 py-0 leading-normal',
            className
          )}
          {...props}
        >
          {placeholder ? (
            <option value="" disabled>
              {placeholder}
            </option>
          ) : null}
          {options
            ? options.map((opt) => (
                <option
                  key={opt.value}
                  value={opt.value}
                  disabled={opt.disabled}
                >
                  {opt.label}
                </option>
              ))
            : children}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
          aria-hidden="true"
        />
      </div>
    )
  }
)
Select.displayName = 'Select'
