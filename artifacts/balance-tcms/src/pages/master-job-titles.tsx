import React from "react";
import { Briefcase } from "lucide-react";
import {
  useListJobTitles,
  useCreateJobTitle,
  useUpdateJobTitle,
  useDeleteJobTitle,
  getListJobTitlesQueryKey,
} from "@workspace/api-client-react";
import { MasterDataPage } from "@/components/MasterDataPage";

export default function MasterJobTitles() {
  const { data, isLoading } = useListJobTitles();
  const create = useCreateJobTitle();
  const update = useUpdateJobTitle();
  const del = useDeleteJobTitle();
  return (
    <MasterDataPage
      titleKey="master.jobTitles.title"
      emptyTitleKey="master.jobTitles.empty.title"
      emptyDescKey="master.jobTitles.empty.desc"
      icon={Briefcase}
      rows={data as any}
      isLoading={isLoading}
      invalidateKey={getListJobTitlesQueryKey()}
      onCreate={async (body) => {
        await create.mutateAsync({ data: body });
      }}
      onUpdate={async (id, body) => {
        await update.mutateAsync({ id, data: body });
      }}
      onDelete={async (id) => {
        await del.mutateAsync({ id });
      }}
    />
  );
}
