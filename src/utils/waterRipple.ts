export function attachWaterRippleListener(): () => void {
  const handlePointerDown = (event: PointerEvent) => {
    const target = event.target as HTMLElement | null;
    const button = target?.closest('.btn-liquid') as HTMLElement | null;
    if (!button) return;
    if (button instanceof HTMLButtonElement && button.disabled) return;

    const rect = button.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 0.9;
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    const ripple = document.createElement('span');
    ripple.className = 'water-ripple-ring';
    ripple.style.width = `${size}px`;
    ripple.style.height = `${size}px`;
    ripple.style.left = `${x}px`;
    ripple.style.top = `${y}px`;

    button.appendChild(ripple);
    window.setTimeout(() => {
      ripple.remove();
    }, 650);
  };

  document.addEventListener('pointerdown', handlePointerDown);
  return () => document.removeEventListener('pointerdown', handlePointerDown);
}
