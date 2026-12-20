import { DataTable, DataTableColumnHeader } from "@/components/ui/data-table";
import { ColumnDef } from "@tanstack/react-table";
import { Checkbox } from "@/components/ui/checkbox";
import { ArrowUpDown, CheckSquare, Columns3, ListChecks, Rows3, Search, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { TaskyPage } from "@/components/TaskyPage";
import { TableIllustration } from "@/components/tasky-illustrations";
import "./table-example.css";

// Example data type
type Payment = {
  id: string;
  amount: number;
  status: "pending" | "processing" | "success" | "failed";
  email: string;
  date: string;
};

// Example data
const payments: Payment[] = [
  {
    id: "m5gr84i9",
    amount: 316,
    status: "success",
    email: "ken99@yahoo.com",
    date: "2023-12-01",
  },
  {
    id: "3u1reuv4",
    amount: 242,
    status: "success",
    email: "Abe45@gmail.com",
    date: "2023-12-02",
  },
  {
    id: "derv1ws0",
    amount: 837,
    status: "processing",
    email: "Monserrat44@gmail.com",
    date: "2023-12-03",
  },
  {
    id: "5kma53ae",
    amount: 874,
    status: "success",
    email: "Silas22@gmail.com",
    date: "2023-12-04",
  },
  {
    id: "bhqecj4p",
    amount: 721,
    status: "failed",
    email: "carmella@hotmail.com",
    date: "2023-12-05",
  },
  {
    id: "7ma83ae",
    amount: 125,
    status: "pending",
    email: "john.doe@example.com",
    date: "2023-12-06",
  },
  {
    id: "9qecj4p",
    amount: 450,
    status: "success",
    email: "jane.smith@example.com",
    date: "2023-12-07",
  },
  {
    id: "2ws0derv",
    amount: 299,
    status: "processing",
    email: "bob.wilson@example.com",
    date: "2023-12-08",
  },
  {
    id: "4i9m5gr8",
    amount: 199,
    status: "failed",
    email: "alice.brown@example.com",
    date: "2023-12-09",
  },
  {
    id: "1euv43u",
    amount: 599,
    status: "success",
    email: "charlie.davis@example.com",
    date: "2023-12-10",
  },
];

// Define columns
const columns: ColumnDef<Payment>[] = [
  {
    id: "select",
    header: ({ table }) => (
      <Checkbox
        checked={
          table.getIsAllPageRowsSelected() ||
          (table.getIsSomePageRowsSelected() && "indeterminate")
        }
        onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
        aria-label="Select all"
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        checked={row.getIsSelected()}
        onCheckedChange={(value) => row.toggleSelected(!!value)}
        aria-label="Select row"
      />
    ),
    enableSorting: false,
    enableHiding: false,
  },
  {
    accessorKey: "id",
    header: "Transaction ID",
    cell: ({ row }) => (
      <div className="font-mono text-xs">{row.getValue("id")}</div>
    ),
  },
  {
    accessorKey: "email",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Email" />
    ),
  },
  {
    accessorKey: "amount",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Amount" />
    ),
    cell: ({ row }) => {
      const amount = parseFloat(row.getValue("amount"));
      const formatted = new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
      }).format(amount);
      return <div className="font-medium">{formatted}</div>;
    },
  },
  {
    accessorKey: "status",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Status" />
    ),
    cell: ({ row }) => {
      const status = row.getValue("status") as string;
      return (
        <span className="te-status" data-status={status}>
          {status}
        </span>
      );
    },
  },
  {
    accessorKey: "date",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Date" />
    ),
    cell: ({ row }) => {
      const date = new Date(row.getValue("date"));
      return (
        <div className="text-muted-foreground">
          {date.toLocaleDateString()}
        </div>
      );
    },
  },
];

const features: { icon: LucideIcon; label: string; hint: string }[] = [
  { icon: ArrowUpDown, label: "Column sorting", hint: "Click on column headers to sort" },
  { icon: CheckSquare, label: "Row selection", hint: "Use checkboxes to select rows" },
  { icon: Rows3, label: "Pagination", hint: "Navigate through pages of data" },
  { icon: Columns3, label: "Column visibility", hint: "Hide/show columns using the dropdown" },
  { icon: Search, label: "Filtering", hint: "Search the email column" },
];

function Example({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section className="te-panel">
      <header>
        <h2>{title}</h2>
        <p>{description}</p>
      </header>
      {children}
    </section>
  );
}

export default function TableExamplePage() {
  return (
    <TaskyPage
      title="Table Example"
      titleTestId="text-table-example-title"
      illustration={<TableIllustration />}
      intro="A demonstration of TanStack Table with sorting, filtering, and selection"
      className="tasky-form table-example"
    >
      {/* About */}
      <section className="te-about" aria-labelledby="te-about-title">
        <span className="ct-icon">
          <ListChecks size={21} />
        </span>
        <div>
          <h2 id="te-about-title">About TanStack Table</h2>
          <p>
            TanStack Table (formerly React Table) is a powerful, lightweight, and extensible data grid library. This
            example demonstrates the following features:
          </p>
          <ul className="te-features">
            {features.map(({ icon: Icon, label, hint }) => (
              <li key={label} title={hint}>
                <Icon size={14} />
                {label}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <Example title="Basic Data Table" description="A simple table with basic features enabled">
        <DataTable
          columns={columns}
          data={payments}
          searchKey="email"
          searchPlaceholder="Filter emails..."
          showPagination={true}
          pageSize={5}
        />
      </Example>

      <Example title="Table without Column Visibility Toggle" description="Same data, but without the column visibility dropdown">
        <DataTable
          columns={columns}
          data={payments}
          searchKey="email"
          searchPlaceholder="Search by email..."
          showColumnVisibility={false}
          showPagination={true}
          pageSize={5}
        />
      </Example>

      <Example title="Table without Pagination" description="All data displayed at once">
        <DataTable columns={columns} data={payments.slice(0, 5)} showPagination={false} />
      </Example>
    </TaskyPage>
  );
}
