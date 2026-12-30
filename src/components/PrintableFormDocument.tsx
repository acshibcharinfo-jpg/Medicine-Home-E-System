import { MedicineRequest } from '../types';
import {
  formatDisplayDate,
  formatMrpNumber,
  formatTimestamp,
  getFormTypeTitle,
  isDrugInternationalCompany,
  parseMrpNumber,
} from '../utils/storage';
import { FormHeader } from './FormHeader';

interface PrintableFormDocumentProps {
  request: MedicineRequest;
  staffSignatureFallback?: string;
  managerSignatureFallback?: string;
  forExport?: boolean;
}

export function PrintableFormDocument({
  request,
  staffSignatureFallback,
  managerSignatureFallback,
  forExport = false,
}: PrintableFormDocumentProps) {
  const staffSignatureSrc = request.staffSignature || staffSignatureFallback;
  const managerSignatureSrc = request.approvedBySignature || managerSignatureFallback;
  const isRequisition = request.type === 'requisition';
  const isExpiredList = request.type === 'expired_list';
  const expiredTotalQty =
    request.type === 'expired'
      ? request.items.reduce((sum, item) => sum + (Number(item.qty) || 0), 0)
      : 0;
  const expiredListTotalQty =
    request.type === 'expired_list'
      ? request.items.reduce((sum, item) => sum + (Number(item.expiredQty) || 0), 0)
      : 0;
  const expiredListTotalMrp =
    request.type === 'expired_list'
      ? request.items.reduce((sum, item) => sum + parseMrpNumber(item.mrp), 0)
      : 0;
  const expiredListDiscountPercent =
    request.type === 'expired_list'
      ? isDrugInternationalCompany(request.companyName)
        ? 21
        : typeof request.discountPercent === 'number' &&
            Number.isFinite(request.discountPercent) &&
            request.discountPercent >= 0
          ? Math.min(request.discountPercent, 100)
          : 0
      : 0;
  const expiredListDiscount =
    Math.round(expiredListTotalMrp * (expiredListDiscountPercent / 100) * 100) / 100;
  const expiredListNetTotal = Math.round((expiredListTotalMrp - expiredListDiscount) * 100) / 100;

  const ROWS_PER_PAGE = 20;
  const totalPages = Math.max(1, Math.ceil(request.items.length / ROWS_PER_PAGE));

  return (
    <div className={forExport ? 'pdf-page-stack' : 'pdf-page-stack space-y-6'}>
      {Array.from({ length: totalPages }, (_, pageIndex) => {
        const start = pageIndex * ROWS_PER_PAGE;
        const end = start + ROWS_PER_PAGE;
        const isLastPage = pageIndex === totalPages - 1;

        return (
          <article
            key={pageIndex}
            className={`pdf-page print-sheet font-['Times_New_Roman',Times,serif] bg-white text-black w-full max-w-[820px] mx-auto rounded-lg flex flex-col ${
              forExport ? 'p-8 min-h-[1176px] overflow-visible' : 'p-6 sm:p-10 sm:min-h-[1080px]'
            }`}
          >
            <FormHeader />

            {/* Form Title Row */}
            <div className="text-center mb-5">
              <h2 className="text-xl font-bold text-black tracking-tight underline underline-offset-4 decoration-black">
                {getFormTypeTitle(request.type)}
              </h2>
            </div>

            {/* Meta Fields */}
            {isExpiredList ? (
              <div className="flex flex-row items-start justify-between gap-3 sm:gap-4 mb-5 text-sm text-black">
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline gap-2 max-w-md">
                    <span className="font-bold text-black shrink-0">Company Name:</span>
                    <span className="font-semibold text-black border-b border-dotted border-black flex-1 pb-0.5">
                      {request.companyName || '—'}
                    </span>
                  </div>
                </div>
                <div className="text-sm text-black tabular-nums text-right shrink-0 whitespace-nowrap">
                  <span className="font-bold text-black">Date: </span>
                  <span className="font-semibold text-black border-b border-dotted border-black pb-0.5 inline-block min-w-[90px] sm:min-w-[100px] text-center">
                    {formatDisplayDate(request.date)}
                  </span>
                </div>
              </div>
            ) : (
              <div className="flex flex-row items-start justify-between gap-3 sm:gap-4 mb-5 text-sm text-black">
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline gap-2 max-w-sm">
                    <span className="text-black shrink-0">
                      {isRequisition ? 'Staff Name:' : 'Submitted By:'}
                    </span>
                    <span className="font-semibold text-black border-b border-dotted border-black flex-1 pb-0.5">
                      {request.staffName}
                    </span>
                  </div>
                </div>
                <div className="text-sm text-black tabular-nums text-right shrink-0 whitespace-nowrap">
                  <span className="text-black">Date: </span>
                  <span className="font-semibold text-black border-b border-dotted border-black pb-0.5 inline-block min-w-[90px] sm:min-w-[100px] text-center">
                    {formatDisplayDate(request.date)}
                  </span>
                </div>
              </div>
            )}

            {/* Data Table */}
            <div className={forExport ? 'print-table-wrap overflow-visible' : 'print-table-wrap overflow-x-auto p-[1px]'}>
              {request.type === 'requisition' ? (
                <table className="w-full border-collapse text-xs sm:text-sm text-black">
                  <thead className="font-['Times_New_Roman',Times,serif]">
                    <tr className="bg-[#F5F5F5] text-black">
                      <th className="border border-black px-2 py-2 text-center font-semibold w-10 whitespace-nowrap">
                        S.L
                      </th>
                      <th
                        className={`border border-black px-3 py-2 text-left font-semibold ${
                          forExport ? 'min-w-[170px]' : 'min-w-[210px] whitespace-nowrap'
                        }`}
                      >
                        Product Name
                      </th>
                      <th className="border border-black px-2 py-2 text-left font-semibold w-20 whitespace-nowrap">
                        Barcode
                      </th>
                      <th className="border border-black px-2 py-2 text-center font-semibold w-20">
                        Stock Quantity
                      </th>
                      <th className="border border-black px-1.5 py-2 text-center font-semibold w-24">
                        Order Quantity
                      </th>
                      <th
                        className={`border border-black px-2.5 py-2 text-left font-semibold ${
                          forExport ? 'min-w-[110px]' : 'min-w-[130px] whitespace-nowrap'
                        }`}
                      >
                        Company Name
                      </th>
                    </tr>
                  </thead>
                  <tbody className="font-['Times_New_Roman',Times,serif] text-[13px] text-black">
                    {request.items.slice(start, end).map((row) => {
                      const hasBoxTotal =
                        row.orderUnit === 'Box' &&
                        Boolean(row.orderBoxTotal) &&
                        Number(row.orderBoxTotal) > 0;
                      return (
                        <tr key={row.id}>
                          <td className="border border-black px-2 py-1.5 text-center tabular-nums align-middle">
                            {row.sl}
                          </td>
                          <td
                            className={`border border-black px-3 py-1.5 font-medium align-middle ${
                              forExport ? 'break-words' : 'whitespace-nowrap'
                            }`}
                          >
                            {row.productName}
                          </td>
                          <td className="border border-black px-2 py-1.5 tabular-nums align-middle whitespace-nowrap">
                            {row.barcode || '—'}
                          </td>
                          <td className="border border-black px-2 py-1.5 text-center tabular-nums whitespace-nowrap align-middle">
                            {row.stockQty || '0'} {row.stockUnit || 'Pcs'}
                          </td>
                          {hasBoxTotal ? (
                            <td className="border border-black p-0 text-center tabular-nums align-middle w-24">
                              <div className="px-1.5 py-1 font-semibold border-b border-black whitespace-nowrap">
                                {row.orderQty} {row.orderUnit}
                              </div>
                              <div className="px-1.5 py-1 font-normal whitespace-nowrap">
                                (Total: {row.orderBoxTotal} Pcs)
                              </div>
                            </td>
                          ) : (
                            <td className="border border-black px-1.5 py-1.5 text-center font-semibold tabular-nums whitespace-nowrap align-middle w-24">
                              {row.orderQty} {row.orderUnit || 'Pcs'}
                            </td>
                          )}
                          <td className="border border-black px-2.5 py-1.5 align-middle">
                            {row.companyName || '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : request.type === 'expired_list' ? (
                <table
                  className={`w-full border-collapse text-black ${
                    forExport ? 'text-sm' : 'text-xs sm:text-sm'
                  }`}
                >
                  <thead className="font-['Times_New_Roman',Times,serif]">
                    <tr className="bg-[#F5F5F5] text-black">
                      <th className="border border-black px-2 py-2 text-center font-semibold w-12 whitespace-nowrap">
                        SL
                      </th>
                      <th className="border border-black px-3 py-2 text-left font-semibold">
                        Product Name
                      </th>
                      <th className="border border-black px-3 py-2 text-right font-semibold w-36 whitespace-nowrap">
                        Expired Quantity
                      </th>
                      <th className="border border-black px-3 py-2 text-right font-semibold min-w-[145px] whitespace-nowrap">
                        MRP
                      </th>
                    </tr>
                  </thead>
                  <tbody className="font-['Times_New_Roman',Times,serif] text-black">
                    {request.items.slice(start, end).map((row) => (
                      <tr key={row.id}>
                        <td className="border border-black px-2 py-1.5 text-center font-normal tabular-nums align-middle">
                          {row.sl}
                        </td>
                        <td className="border border-black px-3 py-1.5 font-normal align-middle break-words">
                          {row.productName}
                        </td>
                        <td className="border border-black px-3 py-1.5 text-right font-normal tabular-nums align-middle whitespace-nowrap">
                          {row.expiredQty || '0'}
                        </td>
                        <td className="border border-black px-3 py-1.5 text-right font-normal tabular-nums align-middle whitespace-nowrap">
                          {row.mrp ? formatMrpNumber(parseMrpNumber(row.mrp)) : '0'}
                        </td>
                      </tr>
                    ))}
                    {isLastPage && (
                      <>
                        <tr className="bg-[#F9F9F9]">
                          <td
                            colSpan={2}
                            className="border border-black px-3 py-2 text-right font-bold"
                          >
                            Total
                          </td>
                          <td className="border border-black px-3 py-2 text-right font-normal tabular-nums whitespace-nowrap">
                            {expiredListTotalQty}
                          </td>
                          <td className="border border-black px-3 py-2 text-right font-normal tabular-nums whitespace-nowrap">
                            {formatMrpNumber(expiredListTotalMrp)} TAKA
                          </td>
                        </tr>
                        <tr>
                          <td
                            colSpan={3}
                            className="border border-black px-3 py-1.5 text-right font-semibold"
                          >
                            Discount ({formatMrpNumber(expiredListDiscountPercent)}%)
                          </td>
                          <td className="border border-black px-3 py-1.5 text-right font-normal tabular-nums whitespace-nowrap">
                            - {formatMrpNumber(expiredListDiscount)} TAKA
                          </td>
                        </tr>
                        <tr className="bg-[#F5F5F5]">
                          <td
                            colSpan={3}
                            className="border border-black px-3 py-2 text-right font-bold"
                          >
                            Total Amount
                          </td>
                          <td className="border border-black px-3 py-2 text-right font-bold underline tabular-nums whitespace-nowrap">
                            {formatMrpNumber(expiredListNetTotal)} TAKA
                          </td>
                        </tr>
                      </>
                    )}
                  </tbody>
                </table>
              ) : (
                <table className="w-full border-collapse text-xs sm:text-sm text-black">
                  <thead className="font-['Times_New_Roman',Times,serif]">
                    <tr className="bg-[#F5F5F5] text-black">
                      <th className="border border-black px-2 py-2 text-center font-semibold w-10 whitespace-nowrap">
                        S.L
                      </th>
                      <th
                        className={`border border-black px-3 py-2 text-left font-semibold ${
                          forExport ? 'min-w-[170px]' : 'min-w-[210px] whitespace-nowrap'
                        }`}
                      >
                        Product Name
                      </th>
                      <th className="border border-black px-2 py-2 text-left font-semibold w-20 whitespace-nowrap">
                        Barcode
                      </th>
                      <th className="border border-black px-2 py-2 text-center font-semibold w-16 whitespace-nowrap">
                        Qty
                      </th>
                      <th className="border border-black px-2.5 py-2 text-left font-semibold whitespace-nowrap">
                        Comment
                      </th>
                      <th
                        className={`border border-black px-2.5 py-2 text-left font-semibold ${
                          forExport ? 'min-w-[110px]' : 'min-w-[130px] whitespace-nowrap'
                        }`}
                      >
                        Company Name
                      </th>
                    </tr>
                  </thead>
                  <tbody className="font-['Times_New_Roman',Times,serif] text-[13px] text-black">
                    {request.items.slice(start, end).map((row) => {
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
                          <td className="border border-black px-2 py-1.5 text-center tabular-nums align-middle">
                            {row.sl}
                          </td>
                          <td
                            className={`border border-black px-3 py-1.5 font-medium align-middle ${
                              forExport ? 'break-words' : 'whitespace-nowrap'
                            }`}
                          >
                            {row.productName}
                          </td>
                          <td className="border border-black px-2 py-1.5 tabular-nums align-middle whitespace-nowrap">
                            {row.barcode || '—'}
                          </td>
                          <td className="border border-black px-2 py-1.5 text-center font-semibold tabular-nums align-middle whitespace-nowrap">
                            {row.qty}
                          </td>
                          <td className="border border-black px-2.5 py-1.5 align-middle">
                            {formattedComment}
                          </td>
                          <td className="border border-black px-2.5 py-1.5 align-middle">
                            {row.companyName || request.companyName || '—'}
                          </td>
                        </tr>
                      );
                    })}
                    {isLastPage && (
                      <tr className="bg-[#F9F9F9]">
                        <td
                          colSpan={3}
                          className="border border-black px-2.5 py-2 text-right font-semibold"
                        >
                          Total Expired / Stock-Out Qty
                        </td>
                        <td className="border border-black px-2.5 py-2 text-center font-bold tabular-nums">
                          {expiredTotalQty}
                        </td>
                        <td colSpan={2} className="border border-black px-2.5 py-2">
                          {request.items.length} line item(s)
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              )}
            </div>

            {/* Rejection Notice */}
            {isLastPage && request.status === 'rejected' && (
              <div className="mt-5 p-3.5 border border-black bg-[#F9F9F9] rounded-md text-sm text-black">
                <p className="font-semibold">Request Rejected</p>
                <p className="mt-0.5 text-xs">
                  Reason: {request.rejectionReason || 'No reason specified.'}
                </p>
                {request.approvedByName && (
                  <p className="mt-1 text-xs text-black tabular-nums">
                    Reviewed by {request.approvedByName} · {formatTimestamp(request.reviewedAt)}
                  </p>
                )}
              </div>
            )}

            {/* Signature Footer — Included on every page */}
            <div
              className={`grid grid-cols-2 gap-10 items-end text-black ${
                forExport ? 'mt-8 pt-3' : 'mt-10 pt-4'
              }`}
            >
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
                    <span className="text-sm font-medium italic text-black">
                      {request.staffName}
                    </span>
                  )}
                </div>
                <div className="border-t border-black pt-1.5">
                  <p className="text-xs font-semibold text-black">{request.staffName}</p>
                  <p className="text-[11px] text-black tabular-nums">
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
                    <span className="text-sm italic font-medium text-black">
                      {request.approvedByName}
                    </span>
                  ) : (
                    <span className="text-xs text-black">
                      {request.status === 'rejected' ? 'Rejected' : 'Pending signature'}
                    </span>
                  )}
                </div>
                <div className="border-t border-black pt-1.5">
                  <p className="text-xs font-semibold text-black">
                    {request.status === 'approved' && request.approvedByName
                      ? request.approvedByName
                      : 'Manager Signature'}
                  </p>
                  <p className="text-[11px] text-black tabular-nums">
                    {request.status === 'approved' && request.reviewedAt
                      ? `${isExpiredList ? 'Approved' : 'Verified'}: ${formatTimestamp(request.reviewedAt)}`
                      : 'Authorized Approval'}
                  </p>
                </div>
              </div>
            </div>

            {totalPages > 1 && (
              <div className="mt-auto pt-4 text-right">
                <span className="text-[11px] font-medium text-black tabular-nums">
                  Page {pageIndex + 1} of {totalPages}
                </span>
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}
