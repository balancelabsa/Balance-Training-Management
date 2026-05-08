import React from "react";
import { MapPin } from "lucide-react";
import {
  useListBranches,
  useCreateBranch,
  useUpdateBranch,
  useDeleteBranch,
  getListBranchesQueryKey,
} from "@workspace/api-client-react";
import { MasterDataPage } from "@/components/MasterDataPage";

export default function MasterBranches() {
  const { data, isLoading } = useListBranches();
  const create = useCreateBranch();
  const update = useUpdateBranch();
  const del = useDeleteBranch();
  return (
    <MasterDataPage
      titleKey="master.branches.title"
      emptyTitleKey="master.branches.empty.title"
      emptyDescKey="master.branches.empty.desc"
      icon={MapPin}
      rows={data as any}
      isLoading={isLoading}
      invalidateKey={getListBranchesQueryKey()}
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
