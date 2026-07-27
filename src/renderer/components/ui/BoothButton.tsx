import type { ButtonHTMLAttributes, ReactElement } from 'react';

type BoothButtonVariant = 'primary' | 'secondary';
type BoothButtonSize = 'default' | 'compact';

interface BoothButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: BoothButtonVariant;
  size?: BoothButtonSize;
}

export function BoothButton({
  variant = 'primary',
  size = 'default',
  className = '',
  type = 'button',
  ...props
}: BoothButtonProps): ReactElement {
  const classes = [
    'booth-button',
    `booth-button--${variant}`,
    size === 'compact' ? 'booth-button--compact' : '',
    className
  ].filter(Boolean).join(' ');

  return <button className={classes} type={type} {...props} />;
}
