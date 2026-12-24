type SectionTitleProps = {
  text: string;
  /** Chữ hiện dần như mực đang loang khi cuộn tới (xem "Chữ lên mực" trong lower/lower.css). */
  ink?: boolean;
};

/** Tiêu đề của một khu; mấy từ đặt giữa hai dấu * thì lùi màu lại. */
export default function SectionTitle({ text, ink }: SectionTitleProps) {
  return (
    <h2 className="section-title" data-ink={ink || undefined}>
      {text.split("*").map((part, index) => (index % 2 ? <em key={index}>{part}</em> : <span key={index}>{part}</span>))}
    </h2>
  );
}
