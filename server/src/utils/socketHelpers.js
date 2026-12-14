const userSocketIDs = new Map();

const emitEvent = (req, event, users, data) => {
  try {
    const io = req.app.get("io");
    const usersSocket = getSockets(users);
    if (!usersSocket || usersSocket.length === 0) return;
    io.to(usersSocket).emit(event, data);
  } catch (error) {
    console.log("emitEvent ::", error);
  }
};

// hum users ka array denge that contains mongodb's _id and this function turns it to array containing soket's socket.id
export const getSockets = (users = []) => {
  const sockets = users
    .map((user) => {
      const id = user?._id ?? user;
      return id ? userSocketIDs.get(id.toString()) : undefined;
    })
    .filter(Boolean);
  return sockets;
};

export { emitEvent, userSocketIDs };
