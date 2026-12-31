import { APP_PLAY_URL, APP_STORE_URL } from "@/lib/data";

// Download buttons for both stores (home page and footer).
export default function StoreButtons({ t, small = false }) {
  const cls = `inline-flex items-center gap-3 bg-pine-800 text-cream hover:bg-pine-900 transition-colors shrink-0 ${
    small ? "ps-4 pe-5 py-2.5 rounded-lg" : "ps-5 pe-6 py-3 rounded-xl shadow-sm"
  }`;
  const label = (over, name) => (
    <span className="flex flex-col items-start leading-none text-start">
      <span className="text-[10px] opacity-85">{over}</span>
      <span className={`${small ? "text-sm" : "text-base"} font-semibold`}>{name}</span>
    </span>
  );
  return (
    <>
      <a href={APP_STORE_URL} target="_blank" rel="noopener noreferrer" className={cls}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M16.4 12.7c0-2.300 1.900-3.400 2-3.500-1.100-1.600-2.800-1.800-3.400-1.800-1.400-.1-2.800.9-3.500.9s-1.800-.8-3-.8C7 7.500 5.600 8.400 4.800 9.700c-1.600 2.800-.4 6.900 1.200 9.200.8 1.100 1.700 2.300 2.900 2.300 1.200 0 1.600-.8 3-.8s1.800.8 3 .7c1.200 0 2-1.100 2.800-2.200.9-1.300 1.200-2.500 1.300-2.600-.1 0-2.500-1-2.600-3.600ZM14.100 5.900c.6-.8 1.100-1.900.9-2.900-.9 0-2 .6-2.700 1.400-.6.700-1.100 1.800-1 2.800 1 .1 2.100-.5 2.800-1.300Z"/>
        </svg>
        {label(t.getItOnApple, t.appStore)}
      </a>
      <a href={APP_PLAY_URL} target="_blank" rel="noopener noreferrer" className={cls}>
        <svg width="22" height="24" viewBox="0 0 22 24" fill="none" aria-hidden="true">
          <path d="M1 1.6 12.8 12 1 22.4a1.2 1.2 0 0 1-.6-1V2.6c0-.4.2-.8.6-1Z" fill="#EA4335"/>
          <path d="M16.9 8.1 12.8 12 1 1.6c.3-.2.8-.2 1.2 0l13.7 6.5Z" fill="#34A853"/>
          <path d="M16.9 15.9 3.2 22.4c-.4.2-.9.2-1.2 0L12.8 12l4.1 3.9Z" fill="#FBBC04"/>
          <path d="M21 10.9c.8.4.8 1.8 0 2.2l-4.1 2-4.1-3.1 4.1-3.1 4.1 2Z" fill="#4285F4"/>
        </svg>
        {label(t.getItOn, t.googlePlay)}
      </a>
    </>
  );
}
