import { useState } from "react";
import { Tags } from "../ui";
import type { Profile } from "../samples";

export function ProfileForm({
  initial,
  save,
}: {
  initial: Profile;
  save: (p: Profile) => void;
}) {
  const [p, set] = useState(initial);
  return (
    <>
      <h2>내 프로필</h2>
      <label>
        닉네임
        <input
          value={p.name}
          onChange={(e) => set({ ...p, name: e.target.value })}
        />
      </label>
      <label>
        연령대 · 비공개
        <select
          value={p.age}
          onChange={(e) => set({ ...p, age: e.target.value })}
        >
          {["10대", "20대", "30대", "40대", "50대 이상"].map((a) => (
            <option key={a}>{a}</option>
          ))}
        </select>
      </label>
      <label>
        성별 · 비공개
        <select
          value={p.gender}
          onChange={(e) => set({ ...p, gender: e.target.value })}
        >
          <option>선택 안 함</option>
          <option>여성</option>
          <option>남성</option>
        </select>
      </label>
      <h3>관심사</h3>
      <Tags tags={p.tags} set={(tags) => set({ ...p, tags })} />
      <button
        className="primary"
        disabled={!p.name.trim()}
        onClick={() => save({ ...p, name: p.name.trim() })}
      >
        저장하기
      </button>
    </>
  );
}
