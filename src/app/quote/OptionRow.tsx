type OptionRowProps = {
  /** "radio": chỉ một dòng được chọn; "checkbox": chọn bao nhiêu cũng được. */
  type?: "radio" | "checkbox";
  name: string;
  note?: string;
  price: string;
  was?: string;
  on: boolean;
  onToggle: () => void;
};

/** Một dòng lựa chọn trong bảng tính phí, bật tắt bằng cần gạt giống trên khối iOS. */
export default function OptionRow({ type = "checkbox", name, note, price, was, on, onToggle }: OptionRowProps) {
  return (
    <label className="option" data-on={on || undefined}>
      <input
        type={type}
        name={type === "radio" ? "calc-package" : undefined}
        checked={on}
        // Bấm lại dòng đang chọn thì bỏ chọn, nên nghe cú bấm chứ không nghe đổi giá trị.
        onClick={type === "radio" ? onToggle : undefined}
        onChange={type === "radio" ? () => undefined : onToggle}
      />
      <span className="lever" aria-hidden="true" />
      <span className="option-text">
        <strong>{name}</strong>
        {note ? <small>{note}</small> : null}
      </span>
      <span className="option-price">
        {was ? <s>{was}</s> : null}
        <b>{price}</b>
      </span>
    </label>
  );
}
