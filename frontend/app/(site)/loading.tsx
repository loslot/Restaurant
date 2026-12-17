export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading" className="relative h-svh overflow-hidden bg-[#D9431E]">
      <div className="skeleton absolute left-1/2 top-[9vh] h-[18vw] w-[80vw] -translate-x-1/2 rounded-3xl" />
      <div className="skeleton absolute bottom-[12vh] left-1/2 h-[24vw] w-[46vw] -translate-x-1/2 rounded-[50%]" />
      <div className="absolute bottom-[14vh] left-10 hidden w-[22rem] space-y-4 xl:block">
        <div className="skeleton h-3 w-48 rounded" />
        <div className="skeleton h-12 w-80 rounded" />
        <div className="skeleton h-20 w-full rounded" />
        <div className="skeleton h-11 w-64 rounded-full" />
      </div>
    </div>
  );
}
