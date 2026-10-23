import { Check } from "lucide-react";

const steps = [
  { status: "requested", label: "Order placed" },
  { status: "accepted", label: "Pharmacy confirmed" },
  { status: "assigned", label: "Rider assigned" },
  { status: "picked_up", label: "Picked up" },
  { status: "delivered", label: "Delivered" },
];

const OrderProgress = ({ status }) => {
  if (["rejected", "cancelled"].includes(status)) {
    return (
      <p className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-800">
        This order was {status}.
      </p>
    );
  }
  const current = steps.findIndex((step) => step.status === status);
  return (
    <ol className="flex items-start">
      {steps.map((step, index) => {
        const done = index <= current;
        return (
          <li key={step.status} className="flex flex-1 flex-col items-center text-center">
            <div className="flex w-full items-center">
              <span className={`h-0.5 flex-1 ${index === 0 ? "invisible" : done ? "bg-green-500" : "bg-slate-200"}`} />
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  done ? "bg-green-500 text-white" : "bg-slate-200 text-slate-500"
                }`}
              >
                {done ? <Check size={15} /> : index + 1}
              </span>
              <span className={`h-0.5 flex-1 ${index === steps.length - 1 ? "invisible" : index < current ? "bg-green-500" : "bg-slate-200"}`} />
            </div>
            <span className={`mt-2 text-[11px] font-medium sm:text-xs ${done ? "text-slate-900" : "text-slate-400"}`}>
              {step.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
};

export default OrderProgress;
