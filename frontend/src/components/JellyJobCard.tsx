import { memo } from "react";
import { motion, type MotionStyle } from "framer-motion";
import { ArrowUpRight, Briefcase, Building2, Calendar, MapPin } from "lucide-react";
import type { Job } from "../types/job";

interface JellyJobCardProps {
  job: Job;
  motionStyle?: MotionStyle;
}

export const JellyJobCard = memo(function JellyJobCard({
  job,
  motionStyle,
}: JellyJobCardProps) {
  return (
    <motion.article
      style={motionStyle}
      className="group relative flex flex-col justify-between rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-[border-color,box-shadow] duration-200 hover:border-[#D0D5DD] hover:shadow-[0_8px_24px_rgba(16,24,40,0.06)] will-change-transform"
    >
      <div>
        <div className="mb-3 flex items-center justify-between gap-3 text-xs text-[#667085]">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#475467]">
            <Building2 className="h-3.5 w-3.5 text-[#3867F5]" aria-hidden="true" />
            <span>{job.company}</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5 text-[#667085]" aria-hidden="true" />
            <time dateTime={job.posted_on}>{job.posted_on}</time>
          </span>
        </div>

        <h3 className="text-lg leading-snug font-semibold tracking-tight text-[#101828]">
          {job.title}
        </h3>

        {job.description && (
          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[#475467]">
            {job.description}
          </p>
        )}

        <div className="mt-4 flex flex-wrap gap-2 text-xs font-medium">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E7EC] bg-[#F7F8FA] px-2.5 py-1 text-[#344054]">
            <MapPin className="h-3.5 w-3.5 text-[#3867F5]" aria-hidden="true" />
            <span>{job.city}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E7EC] bg-[#F7F8FA] px-2.5 py-1 text-[#344054]">
            <Briefcase className="h-3.5 w-3.5 text-[#667085]" aria-hidden="true" />
            <span>{job.experience}</span>
          </span>
          {job.employment_type && (
            <span className="inline-flex items-center rounded-lg border border-[#E4E7EC] bg-[#F7F8FA] px-2.5 py-1 text-[#344054]">
              {job.employment_type}
            </span>
          )}
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-[#EAECF0] pt-4">
        <span className="font-mono text-xs text-[#667085]">{job.id}</span>
        <a
          href={job.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Apply for ${job.title} at ${job.company}`}
          className="relative z-10 inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#3867F5] px-4 py-1.5 text-xs font-medium text-white shadow-[0_1px_2px_rgba(16,24,40,0.08)] transition-colors duration-150 hover:bg-[#2952CC]"
        >
          <span>Apply</span>
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </div>
    </motion.article>
  );
});
