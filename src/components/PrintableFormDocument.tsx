import { MedicineRequest } from '../types';
import { formatDisplayDate, formatTimestamp } from '../utils/storage';
import { FormHeader } from './FormHeader';

interface PrintableFormDocumentProps {
  request: MedicineRequest;
  staffSignatureFallback?: string;
  managerSignatureFallback?: string;
}

export function PrintableFormDocument({
  request,
  staffSignatureFallback,
  managerSignatureFallback,
}: PrintableFormDocumentProps) {
  const staffSignatureSrc = request.staffSignature || staffSignatureFallback;
  const managerSignatureSrc = request.approvedBySignature || managerSignatureFallback;
  const isRequisition = request.type === 'requisition';
  const expiredTotalQty =
    request.type === 'expired'
      ? request.items.reduce((sum, item) => sum + (Number(item.qty) || 0), 0)
      : 0;

  return (
    <article className="print-sheet font-['Times_New_Roman',Times,serif] bg-white text-[#0F1D18] w-full max-w-[820px] mx-auto p-6 sm:p-10 border border-[#DCE3E0] rounded-lg">
      <FormHeader />

      {/* Form Title Row */}
      <div className="text-center mb-5">
        <h2 className="text-xl font-bold text-[#0F1D18] tracking-tight underline underline-offset-4 decoration-[#0B6B53]/50">
          {isRequisition ? 'Requisition From' : 'Expired Medicine List'}
        </h2>
      </div>

      {/* Meta Fields */}
      <div className="flex flex-row items-start justify-between gap-3 sm:gap-4 mb-6 text-sm">
        <div className="flex-1 min-w-0">
          <div className="flex items-baseline gap-2 max-w-sm">
            <span className="text-[#556A62] shrink-0">
              {isRequisition ? 'Staff Name:' : 'Submitted By:'}
            </span>
            <span className="font-semibold text-[#0F1D18] border-b border-dotted border-[#788C84] flex-1 pb-0.5">
              {request.staffName}
            </span>
          </div>
          <p className="text-xs text-[#556A62] mt-1.5 tabular-nums">
            Ref: {request.refNo}
            <span className="mx-2 text-[#9AAEA6]">·</span>
            Status:{' '}
            <span
              className={
                request.status === 'approved'
                  ? 'text-[#15803D] font-semibold'
                  : request.status === 'rejected'
                    ? 'text-[#B91C1C] font-semibold'
                    : request.status === 'draft'
                      ? 'text-[#556A62] font-semibold'
                      : 'text-[#B45309] font-semibold'
              }
            >
              {request.status === 'approved'
                ? 'Approved'
                : request.status === 'rejected'
                  ? 'Rejected'
                  : request.status === 'draft'
                    ? 'Draft'
                    : 'Pending Approval'}
            </span>
          </p>
        </div>
        <div className="text-sm text-[#2C3E37] tabular-nums text-right shrink-0 whitespace-nowrap">
          <span className="text-[#556A62]">Date: </span>
          <span className="font-semibold text-[#0F1D18] border-b border-dotted border-[#788C84] pb-0.5 inline-block min-w-[90px] sm:min-w-[100px] text-center">
            {formatDisplayDate(request.date)}
          </span>
        </div>
      </div>

      {/* Data Table */}
      <div className="overflow-x-auto">
        {request.type === 'requisition' ? (
          <table className="w-full border-collapse text-xs sm:text-sm">
            <thead className="font-['Times_New_Roman',Times,serif]">
              <tr className="bg-[#F2F8F6] text-[#0B3B2E]">
                <th className="border border-[#9AAEA6] px-2 py-2 text-center font-semibold w-10 whitespace-nowrap">
                  S.L
                </th>
                <th className="border border-[#9AAEA6] px-3 py-2 text-left font-semibold min-w-[210px] whitespace-nowrap">
                  Product Name
                </th>
                <th className="border border-[#9AAEA6] px-2 py-2 text-left font-semibold w-20 whitespace-nowrap">
                  Barcode
                </th>
                <th className="border border-[#9AAEA6] px-2 py-2 text-center font-semibold w-20">
                  Stock Quantity
                </th>
                <th className="border border-[#9AAEA6] px-1.5 py-2 text-center font-semibold w-24">
                  Order Quantity
                </th>
                <th className="border border-[#9AAEA6] px-2.5 py-2 text-left font-semibold min-w-[130px] whitespace-nowrap">
                  Company Name
                </th>
              </tr>
            </thead>
            <tbody className="font-['Times_New_Roman',Times,serif] text-[13px] text-black">
              {request.items.map((row) => {
                const hasBoxTotal =
                  row.orderUnit === 'Box' &&
                  Boolean(row.orderBoxTotal) &&
                  Number(row.orderBoxTotal) > 0;
                return (
                  <tr key={row.id}>
                    <td className="border border-[#C5D1CC] px-2 py-1.5 text-center tabular-nums align-middle">
                      {row.sl}
                    </td>
                    <td className="border border-[#C5D1CC] px-3 py-1.5 font-medium align-middle whitespace-nowrap">
                      {row.productName}
                    </td>
                    <td className="border border-[#C5D1CC] px-2 py-1.5 tabular-nums align-middle whitespace-nowrap">
                      {row.barcode || '—'}
                    </td>
                    <td className="border border-[#C5D1CC] px-2 py-1.5 text-center tabular-nums whitespace-nowrap align-middle">
                      {row.stockQty || '0'} {row.stockUnit || 'Pcs'}
                    </td>
                    {hasBoxTotal ? (
                      <td className="border border-[#C5D1CC] p-0 text-center tabular-nums align-middle w-24">
                        <div className="px-1.5 py-1 font-semibold border-b border-[#C5D1CC] whitespace-nowrap">
                          {row.orderQty} {row.orderUnit}
                        </div>
                        <div className="px-1.5 py-1 font-normal whitespace-nowrap">
                          (Total: {row.orderBoxTotal} Pcs)
                        </div>
                      </td>
                    ) : (
                      <td className="border border-[#C5D1CC] px-1.5 py-1.5 text-center font-semibold tabular-nums whitespace-nowrap align-middle w-24">
                        {row.orderQty} {row.orderUnit || 'Pcs'}
                      </td>
                    )}
                    <td className="border border-[#C5D1CC] px-2.5 py-1.5 align-middle">
                      {row.companyName || '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <table className="w-full border-collapse text-xs sm:text-sm">
            <thead className="font-['Times_New_Roman',Times,serif]">
              <tr className="bg-[#F2F8F6] text-[#0B3B2E]">
                <th className="border border-[#9AAEA6] px-2 py-2 text-center font-semibold w-10 whitespace-nowrap">
                  S.L
                </th>
                <th className="border border-[#9AAEA6] px-3 py-2 text-left font-semibold min-w-[210px] whitespace-nowrap">
                  Product Name
                </th>
                <th className="border border-[#9AAEA6] px-2 py-2 text-left font-semibold w-20 whitespace-nowrap">
                  Barcode
                </th>
                <th className="border border-[#9AAEA6] px-2 py-2 text-center font-semibold w-16 whitespace-nowrap">
                  Qty
                </th>
                <th className="border border-[#9AAEA6] px-2.5 py-2 text-left font-semibold whitespace-nowrap">
                  Comment
                </th>
                <th className="border border-[#9AAEA6] px-2.5 py-2 text-left font-semibold min-w-[130px] whitespace-nowrap">
                  Company Name
                </th>
              </tr>
            </thead>
            <tbody className="font-['Times_New_Roman',Times,serif] text-[13px] text-black">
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
                    <td className="border border-[#C5D1CC] px-2 py-1.5 text-center tabular-nums align-middle">
                      {row.sl}
                    </td>
                    <td className="border border-[#C5D1CC] px-3 py-1.5 font-medium align-middle whitespace-nowrap">
                      {row.productName}
                    </td>
                    <td className="border border-[#C5D1CC] px-2 py-1.5 tabular-nums align-middle whitespace-nowrap">
                      {row.barcode || '—'}
                    </td>
                    <td className="border border-[#C5D1CC] px-2 py-1.5 text-center font-semibold tabular-nums align-middle whitespace-nowrap">
                      {row.qty}
                    </td>
                    <td className="border border-[#C5D1CC] px-2.5 py-1.5 align-middle">
                      {formattedComment}
                    </td>
                    <td className="border border-[#C5D1CC] px-2.5 py-1.5 align-middle">
                      {row.companyName || request.companyName || '—'}
                    </td>
                  </tr>
                );
              })}
              <tr className="bg-[#F9FBFA]">
                <td
                  colSpan={3}
                  className="border border-[#C5D1CC] px-2.5 py-2 text-right font-semibold"
                >
                  Total Expired / Stock-Out Qty
                </td>
                <td className="border border-[#C5D1CC] px-2.5 py-2 text-center font-bold tabular-nums">
                  {expiredTotalQty}
                </td>
                <td colSpan={2} className="border border-[#C5D1CC] px-2.5 py-2">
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
            {request.status === 'approved' && managerSignatureSrc ? (
              <img
                src={managerSignatureSrc}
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
