import TableWrapper from '../_components/TableWrapper';
import { requireAdmin } from '@gati/auth/nextjs';
import { gatiAuthConfig } from '@/lib/auth';
import { parsePositiveInt } from '@/lib/security';
import { LogsRequest } from '../../../types';

export default async function LogsErrorsPage(
  props: {
    searchParams?: Promise<{ [key: string]: string | string[] | undefined }>;
  }
) {
  await requireAdmin(gatiAuthConfig);
  const searchParams = await props.searchParams;
  const pageRaw = Array.isArray(searchParams?.page) ? searchParams.page[0] : searchParams?.page;
  const page = parsePositiveInt(pageRaw, { max: 10000 }) ?? 1;

  const res = await fetch(
    `https://api-bot.eze.net.ar/errors?page=${page}`,
    {
      cache: 'no-store'
    }
  );
  if (!res.ok) {
    throw new Error(`No se pudieron cargar los logs (${res.status})`);
  }
  const logs: LogsRequest = await res.json();

  return (
    <div className="px-4 sm:px-6 lg:px-8">
      <div className="sm:flex sm:items-center">
        <div className="sm:flex-auto">
          <h1 className="text-base font-semibold leading-6 text-gray-900">
            Gati-Bot {'"errors"'} logs
          </h1>
          <p className="mt-2 text-sm text-gray-700">
            A list of all the errors the bot outputted in the console.
          </p>
        </div>
      </div>
      <TableWrapper logs={logs} type="errors" />
    </div>
  );
}
