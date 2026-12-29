import { MedicineRequest } from '../types';
import { formatDisplayDate, formatTimestamp } from '../utils/storage';
import { FormHeader } from './FormHeader';

interface PrintableFormDocumentProps {
  request: MedicineRequest;
  staffSignatureFallback?: string;
}

export function PrintableFormDocument({
  request,
  staffSignatureFallback,
}: PrintableFormDocumentProps) {
  const staffSignatureSrc = request.staffSignature || staffSignatureFallback;
  const isRequisition = request.type === 'requisition';
  const expiredTotalQty =
    request.type === 'expired'
      ? request.items.reduce((sum, item) => sum + (Number(item.qty) || 0), 0)
      : 0;

  const orderTotalsSummary = (() => {
    if (request.type !== 'requisition') return '';
    let pcs = 0;
    let box = 0;
    let boxTotalPcs = 0;
    request.items.forEach((item) => {
      const qty = Number(item.orderQty) || 0;
      const unit = item.orderUnit || 'Pcs';
      if (unit === 'Box') {
        box += qty;
        boxTotalPcs += Number(item.orderBoxTotal) || 0;
      } else {
        pcs += qty;
      }
    });
    const parts: string[] = [];
    if (pcs > 0) parts.push(`${pcs} Pcs`);
    if (box > 0) {
      parts.push(boxTotalPcs > 0 ? `${box} Box (Total: ${boxTotalPcs} Pcs)` : `${box} Box`);
    }
    return parts.length > 0 ? parts.join(', ') : '0 Pcs';
  })();

  return (
    <article className="print-sheet bg-white text-[#0F1D18] w-full max-w-[820px] mx-auto p-6 sm:p-10 border border-[#DCE3E0] rounded-lg">
      <FormHeader />

      {/* Form Title Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-5">
        <div>
          <h2 className="text-xl font-bold text-[#0F1D18] tracking-tight underline underline-offset-4 decoration-[#0B6B53]/50">
            {isRequisition ? 'Requisition From' : 'Expired Medicine List'}
          </h2>
          <p className="text-xs text-[#556A62] mt-1.5 font-mono tabular-nums">
            Ref: {request.refNo}
            <span className="mx-2 text-[#9AAEA6]">·</span>
            Status:{' '}
            <span
              className={
                request.status === 'approved'
                  ? 'text-[#15803D] font-semibold'
                  : request.status === 'rejected'
                    ? 'text-[#B91C1C] font-semibold'
                    : 'text-[#B45309] font-semibold'
              }
            >
              {request.status === 'approved'
                ? 'Approved'
                : request.status === 'rejected'
                  ? 'Rejected'
                  : 'Pending Approval'}
            </span>
          </p>
        </div>
        <div className="text-sm text-[#2C3E37] tabular-nums sm:text-right">
          <span className="text-[#556A62]">Date: </span>
          <span className="font-semibold text-[#0F1D18] border-b border-dotted border-[#788C84] pb-0.5 inline-block min-w-[100px] sm:text-center">
            {formatDisplayDate(request.date)}
          </span>
        </div>
      </div>

      {/* Meta Fields */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6 text-sm">
        <div className="flex items-baseline gap-2">
          <span className="text-[#556A62] shrink-0">
            {isRequisition ? 'Staff Name:' : 'Submitted By:'}
          </span>
          <span className="font-semibold text-[#0F1D18] border-b border-dotted border-[#788C84] flex-1 pb-0.5">
            {request.staffName}
          </span>
        </div>
        {!isRequisition ? (
          <div className="flex items-baseline gap-2">
            <span className="text-[#556A62] shrink-0">Company Name:</span>
            <span className="font-semibold text-[#0F1D18] border-b border-dotted border-[#788C84] flex-1 pb-0.5">
              {request.companyName}
            </span>
          </div>
        ) : (
          <div className="flex items-baseline gap-2">
            <span className="text-[#556A62] shrink-0">Total Items:</span>
            <span className="font-semibold text-[#0F1D18] border-b border-dotted border-[#788C84] flex-1 pb-0.5 tabular-nums">
              {request.items.length} ({orderTotalsSummary})
            </span>
          </div>
        )}
      </div>

      {/* Data Table */}
      <div className="overflow-x-auto">
        {request.type === 'requisition' ? (
          <table className="w-full border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-[#F2F8F6] text-[#0B3B2E]">
                <th className="border border-[#9AAEA6] px-2.5 py-2 text-center font-semibold w-12">
                  S.L
                </th>
                <th className="border border-[#9AAEA6] px-2.5 py-2 text-left font-semibold">
                  Product Name
                </th>
                <th className="border border-[#9AAEA6] px-2.5 py-2 text-left font-semibold w-32">
                  Barcode
                </th>
                <th className="border border-[#9AAEA6] px-2.5 py-2 text-right font-semibold w-28">
                  Stock Quantity
                </th>
                <th className="border border-[#9AAEA6] px-2.5 py-2 text-right font-semibold w-28">
                  Order Quantity
                </th>
                <th className="border border-[#9AAEA6] px-2.5 py-2 text-left font-semibold">
                  Company Name
                </th>
              </tr>
            </thead>
            <tbody>
              {request.items.map((row) => (
                <tr key={row.id}>
                  <td className="border border-[#C5D1CC] px-2.5 py-2 text-center tabular-nums text-[#2C3E37]">
                    {row.sl}
                  </td>
                  <td className="border border-[#C5D1CC] px-2.5 py-2 font-medium text-[#0F1D18]">
                    {row.productName}
                  </td>
                  <td className="border border-[#C5D1CC] px-2.5 py-2 font-mono text-xs tabular-nums text-[#2C3E37]">
                    {row.barcode || '—'}
                  </td>
                  <td className="border border-[#C5D1CC] px-2.5 py-2 text-right tabular-nums text-[#2C3E37] whitespace-nowrap">
                    {row.stockQty || '0'} {row.stockUnit || 'Pcs'}
                  </td>
                  <td className="border border-[#C5D1CC] px-2.5 py-2 text-right font-semibold tabular-nums text-[#0F1D18] whitespace-nowrap">
                    <div>
                      {row.orderQty} {row.orderUnit || 'Pcs'}
                    </div>
                    {row.orderUnit === 'Box' &&
                      row.orderBoxTotal &&
                      Number(row.orderBoxTotal) > 0 && (
                        <div className="text-[11px] font-normal text-[#556A62]">
                          (Total: {row.orderBoxTotal} Pcs)
                        </div>
                      )}
                  </td>
                  <td className="border border-[#C5D1CC] px-2.5 py-2 text-[#2C3E37]">
                    {row.companyName || '—'}
                  </td>
                </tr>
              ))}
              <tr className="bg-[#F9FBFA]">
                <td
                  colSpan={4}
                  className="border border-[#C5D1CC] px-2.5 py-2 text-right font-semibold text-[#2C3E37]"
                >
                  Total Order Quantity
                </td>
                <td className="border border-[#C5D1CC] px-2.5 py-2 text-right font-bold tabular-nums text-[#0F1D18] whitespace-nowrap">
                  {orderTotalsSummary}
                </td>
                <td className="border border-[#C5D1CC] px-2.5 py-2 text-xs text-[#556A62]">
                  {request.items.length} line item(s)
                </td>
              </tr>
            </tbody>
          </table>
        ) : (
          <table className="w-full border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-[#F2F8F6] text-[#0B3B2E]">
                <th className="border border-[#9AAEA6] px-2.5 py-2 text-center font-semibold w-12">
                  SL
                </th>
                <th className="border border-[#9AAEA6] px-2.5 py-2 text-left font-semibold">
                  Product Name
                </th>
                <th className="border border-[#9AAEA6] px-2.5 py-2 text-left font-semibold w-36">
                  Barcode
                </th>
                <th className="border border-[#9AAEA6] px-2.5 py-2 text-right font-semibold w-20">
                  Qty
                </th>
                <th className="border border-[#9AAEA6] px-2.5 py-2 text-left font-semibold">
                  Comment
                </th>
                <th className="border border-[#9AAEA6] px-2.5 py-2 text-left font-semibold">
                  Company Name
                </th>
              </tr>
            </thead>
            <tbody>
              {request.items.map((row) => {
                const formattedComment =
                  row.commentType === 'expired'
                    ? row.expiryDate
                      ? `Expired (Exp: ${formatDisplayDate(row.expiryDate)})`
                      : 'Expired'
                    : row.commentType === 'damage'
                      ? 'Damage'
                      : row.comment || '—';
                return (
                  <tr key={row.id}>
                    <td className="border border-[#C5D1CC] px-2.5 py-2 text-center tabular-nums text-[#2C3E37]">
                      {row.sl}
                    </td>
                    <td className="border border-[#C5D1CC] px-2.5 py-2 font-medium text-[#0F1D18]">
                      {row.productName}
                    </td>
                    <td className="border border-[#C5D1CC] px-2.5 py-2 font-mono text-xs tabular-nums text-[#2C3E37]">
                      {row.barcode || '—'}
                    </td>
                    <td className="border border-[#C5D1CC] px-2.5 py-2 text-right font-semibold tabular-nums text-[#0F1D18]">
                      {row.qty}
                    </td>
                    <td className="border border-[#C5D1CC] px-2.5 py-2 text-[#2C3E37]">
                      {formattedComment}
                    </td>
                    <td className="border border-[#C5D1CC] px-2.5 py-2 text-[#2C3E37]">
                      {row.companyName || request.companyName || '—'}
                    </td>
                  </tr>
                );
              })}
              <tr className="bg-[#F9FBFA]">
                <td
                  colSpan={3}
                  className="border border-[#C5D1CC] px-2.5 py-2 text-right font-semibold text-[#2C3E37]"
                >
                  Total Expired / Stock-Out Qty
                </td>
                <td className="border border-[#C5D1CC] px-2.5 py-2 text-right font-bold tabular-nums text-[#0F1D18]">
                  {expiredTotalQty}
                </td>
                <td colSpan={2} className="border border-[#C5D1CC] px-2.5 py-2 text-xs text-[#556A62]">
                  {request.items.length} line item(s)
                </td>
              </tr>
            </tbody>
          </table>
        )}
      </div>

      {/* Rejection Notice */}
      {request.status === 'rejected' && (
        <div className="mt-6 p-3.5 border border-[#FCA5A5] bg-[#FEF2F2] rounded-md text-sm text-[#991B1B]">
          <p className="font-semibold">Request Rejected</p>
          <p className="mt-0.5 text-xs">
            Reason: {request.rejectionReason || 'No reason specified.'}
          </p>
          {request.approvedByName && (
            <p className="mt-1 text-xs text-[#7F1D1D] tabular-nums">
              Reviewed by {request.approvedByName} · {formatTimestamp(request.reviewedAt)}
            </p>
          )}
        </div>
      )}

      {/* Signature Footer */}
      <div className="mt-12 pt-4 grid grid-cols-2 gap-10 items-end">
        <div className="text-center">
          <div className="h-16 flex items-end justify-center pb-1">
            {staffSignatureSrc ? (
              <img
                src={staffSignatureSrc}
                alt={`${request.staffName} signature`}
                referrerPolicy="no-referrer"
                className="max-h-14 max-w-[200px] object-contain"
              />
            ) : (
              <span className="text-sm font-medium italic text-[#2C3E37]">
                {request.staffName}
              </span>
            )}
          </div>
          <div className="border-t border-[#3B4E47] pt-1.5">
            <p className="text-xs font-semibold text-[#0F1D18]">{request.staffName}</p>
            <p className="text-[11px] text-[#556A62] tabular-nums">
              Prepared By (Staff) · {formatTimestamp(request.submittedAt)}
            </p>
          </div>
        </div>

        <div className="text-center">
          <div className="h-16 flex items-end justify-center pb-1">
            {request.status === 'approved' && request.approvedBySignature ? (
              <img
                src={request.approvedBySignature}
                alt={`${request.approvedByName || 'Manager'} signature`}
                referrerPolicy="no-referrer"
                className="max-h-14 max-w-[200px] object-contain"
              />
            ) : request.status === 'approved' ? (
              <span className="text-sm italic font-medium text-[#0B3B2E]">
                {request.approvedByName}
              </span>
            ) : (
              <span className="text-xs text-[#9AAEA6]">
                {request.status === 'rejected' ? 'Rejected' : 'Pending signature'}
              </span>
            )}
          </div>
          <div className="border-t border-[#3B4E47] pt-1.5">
            <p className="text-xs font-semibold text-[#0F1D18]">
              {request.status === 'approved' && request.approvedByName
                ? request.approvedByName
                : 'Manager Signature'}
            </p>
            <p className="text-[11px] text-[#556A62] tabular-nums">
              {request.status === 'approved' && request.reviewedAt
                ? `Approved: ${formatTimestamp(request.reviewedAt)}`
                : 'Authorized Approval'}
            </p>
          </div>
        </div>
      </div>
    </article>
  );
}
