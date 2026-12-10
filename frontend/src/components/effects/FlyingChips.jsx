export default function FlyingChips({ flyingChips }) {
  return flyingChips.map(chip => <span key={chip.id} aria-hidden="true" data-seat={chip.seat}
    className={`flying-chip pot-chip ${chip.type === 'win' ? 'to-seat' : ''}`} />);
}
