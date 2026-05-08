import React from "react";
import { Building2 } from "lucide-react";
import {
  useListDepartments,
  useCreateDepartment,
  useUpdateDepartment,
  useDeleteDepartment,
  getListDepartmentsQueryKey,
} from "@workspace/api-client-react";
import { MasterDataPage } from "@/components/MasterDataPage";

export default function MasterDepartments() {
  const { data, isLoading } = useListDepartments();
  const create = useCreateDepartment();
  const update = useUpdateDepartment();
  const del = useDeleteDepartment();
  return (
    <MasterDataPage
      titleKey="master.departments.title"
      emptyTitleKey="master.departments.empty.title"
      emptyDescKey="master.departments.empty.desc"
      icon={Building2}
      rows={data as any}
      isLoading={isLoading}
      invalidateKey={getListDepartmentsQueryKey()}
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
