function Unauthorized() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
      <div className="text-center">
        <h1 className="text-4xl font-bold">403</h1>
        <p className="mt-3 text-slate-400">
          You are not authorized to access this page.
        </p>
      </div>
    </div>
  );
}

export default Unauthorized;