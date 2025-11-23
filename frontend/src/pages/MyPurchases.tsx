import React, { useEffect, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import ConsumerLayout from "../components/ConsumerLayout"
import { purchasesApi, subscriptionsApi, paymentsApi } from "../api"
import { DataPackagePurchase, SubscriptionPackagePurchase, APIPackagePurchase } from "../types"

type TabKey = "dataPackages" | "subscriptions" | "apiPackages"

export default function MyPurchases() {
  const navigate = useNavigate()
  const [dataPackages, setDataPackages] = useState<DataPackagePurchase[]>([])
  const [subscriptions, setSubscriptions] = useState<SubscriptionPackagePurchase[]>([])
  const [apiPackages, setApiPackages] = useState<APIPackagePurchase[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<TabKey>("dataPackages")
  const [downloading, setDownloading] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [upgrading, setUpgrading] = useState<number | null>(null)
  const [showUpgradeModal, setShowUpgradeModal] = useState(false)
  const [upgradeTarget, setUpgradeTarget] = useState<{
    subscriptionId: number
    currentCycle: string
    daysRemaining?: number
    totalPaid?: number
  } | null>(null)

  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    try {
      setLoading(true)
      setError(null)
      const data = await purchasesApi.getMy()
      setDataPackages(data.dataPackages || [])
      setSubscriptions(data.subscriptions || [])
      setApiPackages(data.apiPackages || [])
    } catch (err: any) {
      console.error("Failed to load data:", err)
      setError(err.response?.data?.message || err.message || "Không thể tải danh sách đã mua")
    } finally {
      setLoading(false)
    }
  }

  const handleDownload = async (purchaseId: number) => {
    setDownloading(purchaseId)
    try {
      const blob = await purchasesApi.downloadDataPackage(purchaseId)
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `ev_charging_data_${purchaseId}_${new Date().toISOString().split("T")[0]}.csv`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      window.URL.revokeObjectURL(url)
      alert("Tải gói dữ liệu thành công!")
      await loadData()
    } catch (err: any) {
      alert("Tải xuống thất bại: " + (err.response?.data?.message || err.message))
    } finally {
      setDownloading(null)
    }
  }

  const handleCancelSubscription = async (subscriptionId: number) => {
    if (!confirm("Bạn có chắc muốn hủy thuê bao này?")) return

    try {
      await purchasesApi.cancelSubscription(subscriptionId)
      alert("Đã hủy thuê bao thành công")
      await loadData()
    } catch (err: any) {
      alert("Hủy thất bại: " + (err.response?.data?.message || err.message))
    }
  }

  const handleUpgradeClick = (subscriptionId: number, currentCycle: string) => {
    const subscription = subscriptions.find((s) => s.subscriptionId === subscriptionId)
    if (subscription) {
      const daysRemaining = Math.max(0, Math.ceil((new Date(subscription.endDate!).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
      setUpgradeTarget({ subscriptionId, currentCycle, daysRemaining, totalPaid: subscription.totalPaid })
    } else {
      setUpgradeTarget({ subscriptionId, currentCycle })
    }
    setShowUpgradeModal(true)
  }

  const handleUpgrade = async (newBillingCycle: "Monthly" | "Quarterly" | "Yearly") => {
    if (!upgradeTarget) return
    setUpgrading(upgradeTarget.subscriptionId)
    try {
      const result = await subscriptionsApi.upgrade(upgradeTarget.subscriptionId, newBillingCycle)
      const paymentResult = await paymentsApi.create({
        paymentType: "SubscriptionPackage",
        referenceId: result.upgrade.newSubscription.subscriptionId,
      })
      if (paymentResult.checkoutUrl) {
        window.location.href = paymentResult.checkoutUrl
      } else {
        throw new Error("Không nhận được đường dẫn thanh toán")
      }
    } catch (err: any) {
      alert("Nâng cấp thất bại: " + (err.response?.data?.message || err.message))
      setUpgrading(null)
    } finally {
      setShowUpgradeModal(false)
      setUpgradeTarget(null)
    }
  }

  const getUpgradeOptions = (currentCycle: string): Array<{ value: "Monthly" | "Quarterly" | "Yearly"; label: string; discount: string }> => {
    if (currentCycle === "Monthly") {
      return [
        { value: "Quarterly", label: "3 tháng", discount: "Giảm 5%" },
        { value: "Yearly", label: "12 tháng", discount: "Giảm 15%" },
      ]
    } else if (currentCycle === "Quarterly") {
      return [{ value: "Yearly", label: "12 tháng", discount: "Giảm 15%" }]
    }
    return []
  }

  const canUpgrade = (billingCycle: string) => billingCycle === "Monthly" || billingCycle === "Quarterly"

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "Active":
        return "bg-green-100 text-green-700 border-green-200"
      case "Pending":
        return "bg-yellow-100 text-yellow-700 border-yellow-200"
      case "Cancelled":
      case "Expired":
        return "bg-gray-100 text-gray-700 border-gray-200"
      default:
        return "bg-gray-100 text-gray-700 border-gray-200"
    }
  }

  return (
    <ConsumerLayout>
      <div className="bg-gray-50 min-h-screen">
        <div className="bg-gradient-to-r from-blue-600 to-indigo-700 text-white py-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <h1 className="text-4xl font-bold mb-3">📦 Gói đã mua</h1>
            <p className="text-blue-100 text-lg">Quản lý gói dữ liệu, thuê bao và quyền API</p>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="bg-white rounded-2xl shadow-lg border border-gray-100 mb-6">
            <div className="flex border-b border-gray-200">
              <button
                onClick={() => setActiveTab("dataPackages")}
                className={`flex-1 px-6 py-4 font-semibold transition-colors ${
                  activeTab === "dataPackages" ? "text-blue-600 border-b-2 border-blue-600" : "text-gray-600 hover:text-gray-900"
                }`}
              >
                📥 Gói dữ liệu ({dataPackages.length})
              </button>
              <button
                onClick={() => setActiveTab("subscriptions")}
                className={`flex-1 px-6 py-4 font-semibold transition-colors ${
                  activeTab === "subscriptions" ? "text-blue-600 border-b-2 border-blue-600" : "text-gray-600 hover:text-gray-900"
                }`}
              >
                📊 Thuê bao ({subscriptions.length})
              </button>
              <button
                onClick={() => setActiveTab("apiPackages")}
                className={`flex-1 px-6 py-4 font-semibold transition-colors ${
                  activeTab === "apiPackages" ? "text-blue-600 border-b-2 border-blue-600" : "text-gray-600 hover:text-gray-900"
                }`}
              >
                🔑 Gói API ({apiPackages.length})
              </button>
            </div>

            {activeTab === "dataPackages" && (
              <div className="p-6">
                {loading ? (
                  <div className="text-center py-12">
                    <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
                    <p className="text-gray-600 mt-4">Đang tải...</p>
                  </div>
                ) : dataPackages.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="text-left py-3 px-4 font-semibold text-gray-700 text-sm">Mã mua</th>
                          <th className="text-left py-3 px-4 font-semibold text-gray-700 text-sm">Tỉnh/Thành</th>
                          <th className="text-left py-3 px-4 font-semibold text-gray-700 text-sm">Quận/Huyện</th>
                          <th className="text-left py-3 px-4 font-semibold text-gray-700 text-sm">Khoảng thời gian</th>
                          <th className="text-right py-3 px-4 font-semibold text-gray-700 text-sm">Bản ghi</th>
                          <th className="text-right py-3 px-4 font-semibold text-gray-700 text-sm">Giá</th>
                          <th className="text-center py-3 px-4 font-semibold text-gray-700 text-sm">Lượt tải</th>
                          <th className="text-center py-3 px-4 font-semibold text-gray-700 text-sm">Trạng thái</th>
                          <th className="text-center py-3 px-4 font-semibold text-gray-700 text-sm">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dataPackages.map((item) => (
                          <tr key={item.purchaseId} className="border-b border-gray-100 hover:bg-gray-50">
                            <td className="py-3 px-4 font-mono text-sm">#{item.purchaseId}</td>
                            <td className="py-3 px-4 text-gray-700">{item.provinceName}</td>
                            <td className="py-3 px-4 text-gray-700">{item.districtName || "Tất cả"}</td>
                            <td className="py-3 px-4 text-sm text-gray-600">
                              {item.startDate && item.endDate
                                ? `${new Date(item.startDate).toLocaleDateString("vi-VN")} - ${new Date(item.endDate).toLocaleDateString("vi-VN")}`
                                : "Tất cả thời gian"}
                            </td>
                            <td className="py-3 px-4 text-right font-medium text-gray-900">{(item.rowCount || 0).toLocaleString()}</td>
                            <td className="py-3 px-4 text-right font-semibold text-gray-900">{(item.totalPrice || 0).toLocaleString()} ₫</td>
                            <td className="py-3 px-4 text-center">
                              <span className={`text-sm ${item.downloadCount >= item.maxDownload ? "text-red-600 font-semibold" : "text-gray-600"}`}>
                                {item.downloadCount}/{item.maxDownload}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-center">
                              <span className={`inline-block px-3 py-1 rounded-full text-xs font-semibold border ${getStatusBadge(item.status)}`}>
                                {item.status}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-center">
                              <button
                                onClick={() => handleDownload(item.purchaseId)}
                                disabled={downloading === item.purchaseId || item.status !== "Active" || item.downloadCount >= item.maxDownload}
                                className="text-blue-600 hover:text-blue-700 font-medium text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                                title={item.downloadCount >= item.maxDownload ? "Đã đạt giới hạn tải" : item.status !== "Active" ? "Giao dịch chưa kích hoạt" : "Tải file CSV"}
                              >
                                {downloading === item.purchaseId ? "Đang tải xuống..." : "Tải CSV"}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <div className="w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                      <svg className="w-12 h-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
                      </svg>
                    </div>
                    <h3 className="text-xl font-semibold text-gray-900 mb-2">Chưa có gói dữ liệu</h3>
                    <p className="text-gray-600 mb-6">Mua gói dữ liệu theo địa điểm</p>
                    <Link
                      to="/buy-data"
                      className="inline-block bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-6 py-3 rounded-xl font-semibold hover:shadow-lg transition-all"
                    >
                      Mua gói dữ liệu →
                    </Link>
                  </div>
                )}
              </div>
            )}

            {activeTab === "subscriptions" && (
              <div className="p-6">
                {loading ? (
                  <div className="text-center py-12">
                    <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
                    <p className="text-gray-600 mt-4">Đang tải...</p>
                  </div>
                ) : subscriptions.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="text-left py-3 px-4 font-semibold text-gray-700 text-sm">ID</th>
                          <th className="text-left py-3 px-4 font-semibold text-gray-700 text-sm">Tỉnh/Thành</th>
                          <th className="text-left py-3 px-4 font-semibold text-gray-700 text-sm">Chu kỳ thanh toán</th>
                          <th className="text-right py-3 px-4 font-semibold text-gray-700 text-sm">Giá mỗi tháng</th>
                          <th className="text-right py-3 px-4 font-semibold text-gray-700 text-sm">Tổng đã trả</th>
                          <th className="text-center py-3 px-4 font-semibold text-gray-700 text-sm">Trạng thái</th>
                          <th className="text-left py-3 px-4 font-semibold text-gray-700 text-sm">Ngày kết thúc</th>
                          <th className="text-center py-3 px-4 font-semibold text-gray-700 text-sm">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody>
                        {subscriptions.map((item) => (
                          <tr key={item.subscriptionId} className="border-b border-gray-100 hover:bg-gray-50">
                            <td className="py-3 px-4 font-mono text-sm">#{item.subscriptionId}</td>
                            <td className="py-3 px-4 text-gray-700">{item.provinceName}</td>
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2">
                                <span className="text-gray-700">{item.billingCycle || "N/A"}</span>
                                {item.status === "Active" && canUpgrade(item.billingCycle) && (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700 border border-blue-200">
                                    Có thể nâng cấp
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-3 px-4 text-right text-gray-600">{(item.monthlyPrice || 0).toLocaleString()} ₫/tháng</td>
                            <td className="py-3 px-4 text-right font-semibold text-gray-900">{(item.totalPaid || 0).toLocaleString()} ₫</td>
                            <td className="py-3 px-4 text-center">
                              <span className={`inline-block px-3 py-1 rounded-full text-xs font-semibold border ${getStatusBadge(item.status)}`}>
                                {item.status}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-sm text-gray-600">
                              {item.endDate ? (
                                <div>
                                  <div>{new Date(item.endDate).toLocaleDateString("vi-VN")}</div>
                                  {item.status === "Active" && (
                                    <div className="text-xs text-blue-600 font-medium">
                                      {Math.max(0, Math.ceil((new Date(item.endDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))} ngày còn lại
                                    </div>
                                  )}
                                </div>
                              ) : "N/A"}
                            </td>
                            <td className="py-3 px-4 text-center">
                              <div className="flex items-center justify-center gap-2">
                                {item.status === "Pending" ? (
                                  <Link to={`/payments?subscriptionId=${item.subscriptionId}`} className="text-green-600 hover:text-green-700 font-medium text-sm">
                                    Thanh toán
                                  </Link>
                                ) : (
                                  <Link to={`/subscriptions/${item.subscriptionId}/dashboard`} className="text-blue-600 hover:text-blue-700 font-medium text-sm">
                                    Xem Dashboard
                                  </Link>
                                )}
                                {item.status === "Active" && (
                                  <>
                                    {canUpgrade(item.billingCycle) && (
                                      <>
                                        <span className="text-gray-300">|</span>
                                        <button
                                          onClick={() => handleUpgradeClick(item.subscriptionId, item.billingCycle)}
                                          className="text-blue-600 hover:text-blue-700 font-medium text-sm flex items-center gap-1"
                                        >
                                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 11l5-5m0 0l5 5m-5-5v12" />
                                          </svg>
                                          Nâng cấp
                                        </button>
                                      </>
                                    )}
                                    <span className="text-gray-300">|</span>
                                    <button onClick={() => handleCancelSubscription(item.subscriptionId)} className="text-red-600 hover:text-red-700 font-medium text-sm">
                                      Hủy
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <div className="w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                      <svg className="w-12 h-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                      </svg>
                    </div>
                    <h3 className="text-xl font-semibold text-gray-900 mb-2">Chưa có thuê bao</h3>
                    <p className="text-gray-600 mb-6">Đăng ký để xem dashboard thời gian thực</p>
                    <Link to="/buy-subscription" className="inline-block bg-gradient-to-r from-purple-600 to-indigo-600 text-white px-6 py-3 rounded-xl font-semibold hover:shadow-lg transition-all">
                      Mua thuê bao →
                    </Link>
                  </div>
                )}
              </div>
            )}

            {activeTab === "apiPackages" && (
              <div className="p-6">
                {loading ? (
                  <div className="text-center py-12">
                    <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
                    <p className="text-gray-600 mt-4">Đang tải...</p>
                  </div>
                ) : apiPackages.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="text-left py-3 px-4 font-semibold text-gray-700 text-sm">ID</th>
                          <th className="text-right py-3 px-4 font-semibold text-gray-700 text-sm">Lượt gọi API</th>
                          <th className="text-right py-3 px-4 font-semibold text-gray-700 text-sm">Đã dùng</th>
                          <th className="text-right py-3 px-4 font-semibold text-gray-700 text-sm">Còn lại</th>
                          <th className="text-right py-3 px-4 font-semibold text-gray-700 text-sm">Giá</th>
                          <th className="text-center py-3 px-4 font-semibold text-gray-700 text-sm">Trạng thái</th>
                          <th className="text-center py-3 px-4 font-semibold text-gray-700 text-sm">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody>
                        {apiPackages.map((item) => (
                          <tr key={item.purchaseId} className="border-b border-gray-100 hover:bg-gray-50">
                            <td className="py-3 px-4 font-mono text-sm">#{item.purchaseId}</td>
                            <td className="py-3 px-4 text-right font-medium text-gray-900">{(item.totalAPICalls || 0).toLocaleString()}</td>
                            <td className="py-3 px-4 text-right text-orange-600 font-medium">{(item.apiCallsUsed || 0).toLocaleString()}</td>
                            <td className="py-3 px-4 text-right text-green-600 font-medium">{(item.apiCallsRemaining || 0).toLocaleString()}</td>
                            <td className="py-3 px-4 text-right font-semibold text-gray-900">{(item.totalPrice || 0).toLocaleString()} ₫</td>
                            <td className="py-3 px-4 text-center">
                              <span className={`inline-block px-3 py-1 rounded-full text-xs font-semibold border ${getStatusBadge(item.status)}`}>
                                {item.status}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-center">
                              <Link to={`/api-packages/${item.purchaseId}/keys`} className="text-blue-600 hover:text-blue-700 font-medium text-sm">
                                Quản lý khóa
                              </Link>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <div className="w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                      <svg className="w-12 h-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                      </svg>
                    </div>
                    <h3 className="text-xl font-semibold text-gray-900 mb-2">Chưa có gói API</h3>
                    <p className="text-gray-600 mb-6">Mua quyền API để truy cập dữ liệu lập trình</p>
                    <Link to="/buy-api" className="inline-block bg-gradient-to-r from-indigo-600 to-purple-600 text-white px-6 py-3 rounded-xl font-semibold hover:shadow-lg transition-all">
                      Mua gói API →
                    </Link>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="bg-blue-50 rounded-2xl p-6 border border-blue-200">
            <h3 className="font-bold text-blue-900 mb-3">📘 Hướng dẫn mua</h3>
            <ul className="space-y-2 text-sm text-blue-800">
              <li className="flex items-start gap-2">
                <span>•</span>
                <span><strong>Gói dữ liệu:</strong> Mua một lần dữ liệu lịch sử theo khu vực</span>
              </li>
              <li className="flex items-start gap-2">
                <span>•</span>
                <span><strong>Thuê bao:</strong> Dashboard thời gian thực, tự gia hạn</span>
              </li>
              <li className="flex items-start gap-2">
                <span>•</span>
                <span><strong>Gói API:</strong> Truy cập lập trình với API key và giới hạn lượt gọi</span>
              </li>
              <li className="flex items-start gap-2">
                <span>•</span>
                <span>Tất cả giá bằng VNĐ (₫)</span>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {showUpgradeModal && upgradeTarget && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-2xl font-bold text-gray-900">Nâng cấp gói</h3>
              <button
                onClick={() => {
                  setShowUpgradeModal(false)
                  setUpgradeTarget(null)
                }}
                disabled={upgrading !== null}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <p className="text-gray-600 mb-4">Chọn chu kỳ thanh toán dài hơn và nhận hoàn tiền theo tỷ lệ cho thời gian còn lại.</p>

            {upgradeTarget.daysRemaining !== undefined && upgradeTarget.totalPaid !== undefined && (
              <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl p-4 mb-6 border border-blue-200">
                <div className="flex items-center gap-2 mb-3">
                  <svg className="w-5 h-5 text-blue-600" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
                  </svg>
                  <h4 className="font-bold text-blue-900">Gói hiện tại</h4>
                </div>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <div className="text-blue-600 font-medium">Chu kỳ</div>
                    <div className="text-blue-900 font-bold">{upgradeTarget.currentCycle}</div>
                  </div>
                  <div>
                    <div className="text-blue-600 font-medium">Còn lại</div>
                    <div className="text-blue-900 font-bold">{upgradeTarget.daysRemaining} ngày</div>
                  </div>
                  <div className="col-span-2">
                    <div className="text-blue-600 font-medium">Giá đã trả</div>
                    <div className="text-blue-900 font-bold">{upgradeTarget.totalPaid.toLocaleString()} ₫</div>
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-3 mb-6">
              <h4 className="font-semibold text-gray-900 text-sm">Chọn gói mới:</h4>
              {getUpgradeOptions(upgradeTarget.currentCycle).map((option) => (
                <button
                  key={option.value}
                  onClick={() => handleUpgrade(option.value)}
                  disabled={upgrading !== null}
                  className="w-full p-4 border-2 border-gray-200 rounded-xl hover:border-blue-500 hover:bg-blue-50 transition-all text-left disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-bold text-gray-900">{option.label}</div>
                      <div className="text-sm text-green-600 font-medium">Giảm giá {option.discount}</div>
                    </div>
                    <div className="text-blue-600">
                      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                      </svg>
                    </div>
                  </div>
                </button>
              ))}
            </div>

            <div className="bg-green-50 rounded-lg p-4 mb-4 border border-green-200">
              <div className="flex items-start gap-2 text-sm text-green-800">
                <svg className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                <div>
                  <strong>Cách tính hoàn tiền:</strong> Số tiền hoàn = (Số ngày còn lại / Tổng số ngày) × Giá đã trả. Số tiền này sẽ được trừ vào gói mới.
                </div>
              </div>
            </div>

            <button
              onClick={() => {
                setShowUpgradeModal(false)
                setUpgradeTarget(null)
              }}
              disabled={upgrading !== null}
              className="w-full bg-gray-100 text-gray-700 py-3 rounded-lg font-semibold hover:bg-gray-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Hủy
            </button>
          </div>
        </div>
      )}
    </ConsumerLayout>
  )
}
